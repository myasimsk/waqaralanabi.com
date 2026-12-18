import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const dateRange = z.object({ from: z.iso.date(), to: z.iso.date(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
}).refine(({from,to})=>from<=to);
const expense = z.object({
  id: z.string().uuid(),
  description: z.string().trim().min(3).max(160),
  category: z.enum(["shipping","marketing","supplies","operations","other"]),
  date: z.iso.date(),
  amountMinor: z.number().int().min(1).max(10_000_000_000),
});

async function readSummary(from: string, to: string) {
  const { rows:[summary] } = await db.query(
    `WITH delivered AS (
      SELECT o.* FROM orders o WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR'
      AND (o.delivered_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2
    ), sales AS (
      SELECT COALESCE(sum(subtotal_minor),0) AS merchandise, COALESCE(sum(shipping_minor),0) AS shipping,
        COALESCE(sum(discount_minor) FILTER(WHERE NOT EXISTS(SELECT 1 FROM order_return_requests r WHERE r.replacement_order_id=d.id)),0) AS discounts
      FROM delivered d
    ), costs AS (
      SELECT COALESCE(sum(i.quantity*i.unit_cost_minor),0) AS delivered_cost,
        COALESCE(sum(i.quantity) FILTER(WHERE i.unit_cost_minor IS NULL),0) AS missing_delivered
      FROM delivered d JOIN order_items i ON i.order_id=d.id
    ), settled AS (
      SELECT COALESCE(sum(l.credit_minor+l.wallet_restore_minor),0) AS returned
      FROM order_return_requests r JOIN order_return_items l ON l.request_id=r.id JOIN orders o ON o.id=r.order_id
      WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND r.status='completed'
      AND (r.completed_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2
    ), recovered AS (
      SELECT COALESCE(sum(i.unit_cost_minor*(l.quantity-l.damaged_units)),0) AS recovered_cost,
        COALESCE(sum(l.quantity-l.damaged_units) FILTER(WHERE i.unit_cost_minor IS NULL),0) AS missing_recovered
      FROM order_return_items l JOIN order_items i ON l.order_item_id=i.id JOIN orders o ON o.id=i.order_id
      WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND EXISTS(
        SELECT 1 FROM admin_audit_logs a WHERE a.entity_id=l.request_id AND a.action='return.inspect_pass'
        AND a.metadata->>'restocked'='true' AND (a.created_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)
    )
    SELECT sales.*,costs.*,settled.*,recovered.*,
           (SELECT COALESCE(sum(p.amount_minor),0) FROM payments p JOIN orders o ON o.id=p.order_id
            WHERE o.order_number LIKE 'WAT-%' AND p.currency='PKR' AND p.status='paid'
            AND (p.paid_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS paid,
           (SELECT COALESCE(sum(r.refund_minor),0) FROM order_return_requests r JOIN orders o ON o.id=r.order_id
            WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND r.status='completed'
            AND (COALESCE(r.completed_at,r.updated_at) AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS refunded,
           (SELECT COALESCE(sum(r.store_credit_issued_minor),0) FROM order_return_requests r JOIN orders o ON o.id=r.order_id
            WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND r.status='completed'
            AND (r.completed_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS return_credit,
           (SELECT COALESCE(sum(e.delta_minor),0) FROM store_credit_entries e
            WHERE e.return_id IS NOT NULL AND e.kind='issued' AND e.source='promotion'
            AND (e.created_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS refund_rewards,
           (SELECT COALESCE(sum(balance_minor),0) FROM store_credit_wallets)::text AS outstanding_credit_liability,
           (SELECT COALESCE(sum(i.unit_cost_minor*i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id
            JOIN payments p ON p.order_id=o.id WHERE o.order_number LIKE 'WAT-%' AND p.currency='PKR' AND p.status='paid'
            AND (p.paid_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS known_item_cost,
           (SELECT COALESCE(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id
            JOIN payments p ON p.order_id=o.id WHERE o.order_number LIKE 'WAT-%' AND p.currency='PKR' AND p.status='paid'
            AND i.unit_cost_minor IS NULL AND (p.paid_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2)::text AS units_without_cost,
           (SELECT COALESCE(sum(amount_minor),0) FROM preview_expenses
            WHERE voided_at IS NULL AND expense_date BETWEEN $1 AND $2)::text AS expenses FROM sales,costs,settled,recovered`, [from,to],
  );
  const revenue=BigInt(summary.merchandise)-BigInt(summary.discounts)+BigInt(summary.shipping)-BigInt(summary.returned);
  const grossProfit=BigInt(summary.missing_delivered)||BigInt(summary.missing_recovered)?null:
    (revenue-BigInt(summary.delivered_cost)+BigInt(summary.recovered_cost)).toString();
  return {
    ...summary, net_revenue:revenue.toString(), gross_profit:grossProfit,
    cash_after_known_costs: (BigInt(summary.paid)-BigInt(summary.refunded)-BigInt(summary.expenses)-BigInt(summary.known_item_cost)).toString(),
  };
}

export async function financeRoutes(app: FastifyInstance) {
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Finance access is restricted." });
    const dates = dateRange.safeParse(request.query);
    if (!dates.success) return reply.code(400).send({ message: "Enter a valid date range." });
    const {from,to,offset}=dates.data;
    const [summary, expenses] = await Promise.all([
      readSummary(from,to),
      db.query(
        `SELECT id,description,category,expense_date::text,amount_minor,voided_at,void_reason
         FROM preview_expenses WHERE expense_date BETWEEN $1 AND $2
         ORDER BY expense_date DESC,recorded_at DESC,id LIMIT 51 OFFSET $3`, [from,to,offset],
      ),
    ]);
    return { summary, expenses:expenses.rows.slice(0,50), hasMore:expenses.rows.length>50 };
  });

  app.get("/summary.csv", async (request, reply) => {
    const admin = await requireAdmin(request,reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message:"Finance access is restricted." });
    const dates=dateRange.safeParse(request.query);
    if (!dates.success) return reply.code(400).send({ message:"Enter a valid date range." });
    const {from,to}=dates.data;
    const summary=await readSummary(from,to);
    const columns=["merchandise","discounts","shipping","returned","net_revenue","delivered_cost","recovered_cost","gross_profit","missing_delivered","missing_recovered","paid","refunded","return_credit","refund_rewards","outstanding_credit_liability","expenses","known_item_cost","units_without_cost","cash_after_known_costs"] as const;
    const csv=[
      "from,to,currency,mode,"+columns.map(key=>["units_without_cost","missing_delivered","missing_recovered"].includes(key)?key:key+"_minor").join(","),
      [from,to,"PKR","simulated",...columns.map(key=>summary[key])].join(","),
    ].join("\r\n")+"\r\n";
    return reply.header("Content-Disposition", 'attachment; filename="wa-finance-'+from+'-to-'+to+'.csv"')
      .header("Cache-Control","private, no-store").type("text/csv; charset=utf-8").send(csv);
  });

  app.post("/expenses", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Finance access is restricted." });
    const parsed = expense.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Enter a valid expense, date and amount." });
    const data = parsed.data;
    const result = await db.query(
      `INSERT INTO preview_expenses (id,description,category,expense_date,amount_minor,recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING RETURNING id`,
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
