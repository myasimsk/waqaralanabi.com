import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const dateRange = z.object({ scope:z.enum(["full","summary"]).default("full"), from: z.iso.date(), to: z.iso.date(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
}).refine(({from,to})=>from<=to);
const expense = z.object({
  id: z.string().uuid(),
  description: z.string().trim().min(3).max(160),
  category: z.enum(["shipping","marketing","supplies","operations","other","packaging","salaries"]),
  date: z.iso.date(),
  amountMinor: z.number().int().min(1).max(10_000_000_000),
});

const metrics=["merchandise","discounts","shipping","returned","delivered_cost","recovered_cost","missing_delivered",
  "missing_recovered","paid","refunded","return_credit","refund_rewards","known_item_cost","units_without_cost",
  "goods_received","supplier_invoice","supplier_payment",...expense.shape.category.options.map(k=>"expense_"+k)];
const columns=[...metrics,"expenses","net_revenue","cost_of_sales","gross_profit","operating_result","cash_movement","cash_after_known_costs"];
const amounts=()=>Object.fromEntries(metrics.map(key=>[key,0n])) as Record<string,bigint>;
function calculate(data:Record<string,bigint>){
  const get=(key:string)=>data[key]??0n;
  const revenue=get("merchandise")-get("discounts")+get("shipping")-get("returned");
  const cost=get("delivered_cost")-get("recovered_cost");
  const incomplete=get("missing_delivered")+get("missing_recovered")>0n;
  const expenses=expense.shape.category.options.reduce((a,k)=>a+get("expense_"+k),0n);
  const receipts=get("paid")-get("refunded")-expenses;
  const result:Record<string,string|null>=Object.fromEntries(Object.entries(data).map(([key,n])=>[key,n.toString()]));
  return Object.assign(result,{
    expenses:String(expenses),net_revenue:String(revenue),cost_of_sales:incomplete?null:String(cost),
    gross_profit:incomplete?null:String(revenue-cost),operating_result:incomplete?null:String(revenue-cost-expenses),
    cash_movement:String(receipts-get("supplier_payment")),
    // Retain the original comparison for existing API consumers.
    cash_after_known_costs:String(receipts-get("known_item_cost")),
  });
}

async function readReport(from:string,to:string,offset?:number){
  const c=await db.connect();
  try{
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const events=await c.query(`SELECT to_char(day,'YYYY-MM') AS month,metric,sum(amount)::text AS amount
      FROM preview_finance_events WHERE day BETWEEN $1 AND $2 GROUP BY 1,2 ORDER BY 1 DESC`,[from,to]);
    const total=amounts(), months=new Map<string,ReturnType<typeof amounts>>();
    for(const {month,metric,amount} of events.rows){
      if(!Object.hasOwn(total,metric))throw Error("Unknown statement column");
      const data=months.get(month)??amounts();
      data[metric]=BigInt(amount);
      total[metric]=total[metric]!+data[metric]!;
      months.set(month,data);
    }
    const monthly=Array.from(months,([month,row])=>({month,...calculate(row)}));
    const snapshot=(await c.query(`SELECT
      (SELECT COALESCE(sum(balance_minor),0)::text FROM store_credit_wallets) AS outstanding_credit_liability,
      COALESCE(sum(p.amount_minor) FILTER(WHERE o.payment_method='cod'),0)::text AS cod_pending,
      COALESCE(sum(p.amount_minor) FILTER(WHERE o.payment_method='bank_transfer'),0)::text AS bank_pending
      FROM payments p JOIN orders o ON o.id=p.order_id
      WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND p.currency='PKR' AND p.status='pending'
        AND o.status IN ('pending_payment','confirmed','processing','shipped')
        AND COALESCE(o.warehouse_stage,'') NOT IN ('returning','returned','review')`)).rows[0];
    const summary:Record<string,string|null>={...calculate(total),...snapshot};
    if(offset===undefined){
      await c.query("COMMIT");
      return {summary,monthly};
    }
    const expenses=await c.query(
      `SELECT id,description,category,expense_date::text,amount_minor,voided_at,void_reason
       FROM preview_expenses WHERE expense_date BETWEEN $1 AND $2
       ORDER BY expense_date DESC,recorded_at DESC,id LIMIT 51 OFFSET $3`,[from,to,offset]);
    const purchases=await c.query(`SELECT * FROM preview_supplier_balances ORDER BY balance DESC,name,reference`);
    const entries=await c.query(`SELECT id,purchase_id,kind,reference,amount_minor,recorded_at,voided_at,void_reason
      FROM preview_supplier_entries ORDER BY recorded_at DESC,id`);
    await c.query("COMMIT");
    return {summary,monthly,purchases:purchases.rows,entries:entries.rows,expenses:expenses.rows.slice(0,50),hasMore:expenses.rows.length>50};
  }catch(error){
    await c.query("ROLLBACK").catch(()=>{});
    throw error;
  }finally{c.release();}
}

const entry=z.discriminatedUnion("kind",[
  z.object({kind:z.enum(["invoice","payment"]),purchase:z.uuid(),id:z.uuid(),
    reference:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 ._/-]{1,59}$/).transform(s=>s.toUpperCase()),
    amountMinor:expense.shape.amountMinor}),
  z.object({kind:z.literal("void"),purchase:z.uuid(),id:z.uuid(),reason:z.string().trim().min(5).max(300)})
]);
class Conflict extends Error {}
async function recordSupplier(d:z.infer<typeof entry>,actor:string){
  const c=await db.connect();
  try{
    await c.query("BEGIN");
    // Serialise with receiving and with other entries against this purchase.
    if(!(await c.query("SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE",[d.purchase])).rowCount)
      throw new Conflict("Choose an existing purchase order.");
    if(d.kind==="void"){
      if(!(await c.query(`UPDATE preview_supplier_entries SET voided_at=now(),void_reason=$3
         WHERE id=$1 AND purchase_id=$2 AND voided_at IS NULL RETURNING id`,[d.id,d.purchase,d.reason])).rowCount)
        throw new Conflict("The entry is missing or already voided.");
    }else{
      await c.query(`INSERT INTO preview_supplier_entries(id,purchase_id,supplier_id,kind,reference,amount_minor,recorded_by)
        SELECT $1,id,supplier_id,$3,$4,$5,$6 FROM purchase_orders WHERE id=$2`,
        [d.id,d.purchase,d.kind,d.reference,d.amountMinor,actor]);
    }
    const balance=(await c.query("SELECT * FROM preview_supplier_balances WHERE id=$1",[d.purchase])).rows[0];
    if(BigInt(balance.invoiced)>BigInt(balance.received))throw new Conflict("Invoices exceed the recorded value received.");
    if(BigInt(balance.balance)<0n)throw new Conflict("Recorded payments cannot exceed invoices. Check the open balance.");
    await c.query(`INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata)
      VALUES($1,$2,'preview_supplier_entry',$3,$4,$5)`,
      [actor,"finance.supplier_"+d.kind,d.id,d.kind==="void"?d.reason:d.reference,JSON.stringify(d)]);
    await c.query("COMMIT");
  }catch(error){
    await c.query("ROLLBACK").catch(()=>{});
    if((error as {code?:string}).code==="23505")throw new Conflict("Duplicate entry or supplier reference. Check the register.");
    throw error;
  }finally{c.release();}
}

export async function financeRoutes(app: FastifyInstance) {
  app.addHook("onRequest",async(_request,reply)=>{reply.header("Cache-Control","private, no-store");});
  app.post("/supplier-entries",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(admin.role!=="owner")return reply.code(403).send({message:"Only the owner can change supplier records."});
    const parsed=entry.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Check the purchase, reference and amount or correction reason."});
    try{
      await recordSupplier(parsed.data,admin.id);
      return {recorded:true};
    }catch(error){
      if(error instanceof Conflict)return reply.code(409).send({message:error.message});
      throw error;
    }
  });
  app.get("/",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Finance access is restricted."});
    const dates=dateRange.safeParse(request.query);
    if(!dates.success)return reply.code(400).send({message:"Enter a valid date range."});
    const {from,to,offset}=dates.data;
    return readReport(from,to,dates.data.scope==="summary"?undefined:offset);
  });
  for(const format of ["summary","monthly"]){
    app.get("/"+format+".csv",async(request,reply)=>{
      const admin=await requireAdmin(request,reply);
      if(!admin)return;
      if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Finance access is restricted."});
      const dates=dateRange.safeParse(request.query);
      if(!dates.success)return reply.code(400).send({message:"Enter a valid date range."});
      const {from,to}=dates.data;
      const {summary,monthly}=await readReport(from,to);
      const split=format==="monthly";
      const keys=split?columns:[...columns,"outstanding_credit_liability","cod_pending","bank_pending"];
      const rows:Record<string,string|null>[]=split?monthly:[summary];
      const csv=[
        "from,to,currency,mode,"+(split?"month,":"")+keys.map(key=>["units_without_cost","missing_delivered","missing_recovered"].includes(key)?key:key+"_minor").join(","),
        ...rows.map(row=>[from,to,"PKR","simulated",...(split?[row.month]:[]),...keys.map(key=>row[key])].join(",")),
      ].join("\r\n")+"\r\n";
      return reply.header("Content-Disposition",'attachment; filename="wa-'+(split?"monthly":"finance")+'-'+from+'-to-'+to+'.csv"')
        .type("text/csv; charset=utf-8").send(csv);
    });
  }

  app.post("/expenses", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Finance access is restricted." });
    const parsed = expense.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Enter a valid expense, date and amount." });
    const data = parsed.data;
    const result = await db.query(
      `WITH saved AS (INSERT INTO preview_expenses (id,description,category,expense_date,amount_minor,recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING RETURNING id), audit AS (
         INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason)
         SELECT $6,'finance.expense_recorded','preview_expense',id,$3 FROM saved
       ) SELECT id FROM saved`,
      [data.id,data.description,data.category,data.date,data.amountMinor,admin.id],
    );
    if (result.rowCount) return reply.code(201).send({ id:data.id });
    const existing = await db.query(
      `SELECT id FROM preview_expenses WHERE id=$1 AND description=$2 AND category=$3
        AND expense_date=$4 AND amount_minor=$5 AND recorded_by=$6`,
      [data.id,data.description,data.category,data.date,data.amountMinor,admin.id],
    );
    if (!existing.rowCount) return reply.code(409).send({ message: "This expense submission ID has already been used." });
    return { id:data.id };
  });

  app.patch<{ Params:{id:string} }>("/expenses/:id", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role!=="owner") return reply.code(403).send({ message: "Only the owner can void expenses." });
    const id=z.string().uuid().safeParse(request.params.id);
    const parsed=z.object({ reason:z.string().trim().min(5).max(300) }).safeParse(request.body);
    if (!id.success||!parsed.success) return reply.code(400).send({ message: "Enter a valid void reason." });
    const result=await db.query(
      `WITH changed AS (
         UPDATE preview_expenses SET voided_at=now(),void_reason=$2 WHERE id=$1 AND voided_at IS NULL RETURNING id
       ), audit AS (
         INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason)
         SELECT $3,'finance.expense_voided','preview_expense',id,$2 FROM changed
       )
       SELECT id FROM changed`, [id.data,parsed.data.reason,admin.id],
    );
    if (!result.rowCount) return reply.code(409).send({ message: "Expense is missing or already voided." });
    return { voided:true };
  });
}
