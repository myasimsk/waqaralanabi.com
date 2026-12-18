import type {FastifyInstance} from "fastify";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {db} from "../db/pool.js";
import {requireAdmin} from "./admin.js";

const allowed=(role:string)=>["owner","manager"].includes(role);
const eligible="o.order_number LIKE 'WAT-%' AND o.payment_method='bank_transfer' AND p.status='paid' AND p.amount_minor>0 AND p.currency='PKR'";
export async function operationsFinanceRoutes(app:FastifyInstance){
 app.get("/admin/operations/finance",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(!allowed(admin.role))return reply.code(403).send();
  const range=z.object({from:z.iso.date(),to:z.iso.date()}).safeParse(req.query);
  if(!range.success||range.data.from>range.data.to)return reply.code(400).send({message:"Select a reporting date range."});
  const {from,to}=range.data;
  const [expenses,invoices,payments,tax]=await Promise.all([
   db.query("SELECT e.id,e.category,e.description,e.amount_minor,e.expense_date,d.id AS document FROM preview_expenses e LEFT JOIN preview_finance_documents d ON d.expense_id=e.id WHERE e.voided_at IS NULL ORDER BY expense_date DESC LIMIT 100"),
   db.query("SELECT e.id,e.reference,e.amount_minor,d.id AS document FROM preview_supplier_entries e LEFT JOIN preview_finance_documents d ON d.supplier_entry_id=e.id WHERE e.kind='invoice' AND e.voided_at IS NULL ORDER BY e.recorded_at DESC LIMIT 100"),
   db.query(`SELECT p.id,o.order_number,p.amount_minor,p.paid_at,m.reference,m.statement_date FROM payments p JOIN orders o ON o.id=p.order_id LEFT JOIN preview_bank_matches m ON m.payment_id=p.id WHERE ${eligible} ORDER BY p.paid_at DESC LIMIT 100`),
   db.query("SELECT (delivered_at AT TIME ZONE 'Asia/Karachi')::date::text AS day,count(*)::int AS orders,sum(tax_minor) AS recorded_tax_minor FROM orders WHERE order_number LIKE 'WAT-%' AND currency='PKR' AND (delivered_at AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1",[from,to])
  ]);
  return {expenses:expenses.rows,invoices:invoices.rows,payments:payments.rows,tax:tax.rows};
 });
 app.post("/admin/operations/document",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(admin.role!=="owner")return reply.code(403).send();
  const parsed=z.object({target:z.uuid(),kind:z.enum(["expense","invoice"]),mime:z.enum(["application/pdf","image/png","image/jpeg"]),data:z.string().max(2796204).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).safeParse(req.body);
  if(!parsed.success)return reply.code(400).send({message:"Use PDF, JPEG or PNG up to 2 MB."});
  const d=parsed.data,bytes=Buffer.from(d.data,"base64");
  const signature=d.mime==="application/pdf"?"255044462d":d.mime==="image/jpeg"?"ffd8ff":"89504e470d0a1a0a";
  if(bytes.length>2097152||!bytes.toString("hex",0,8).startsWith(signature))return reply.code(400).send({message:"File does not match the selected format."});
  const expense=d.kind==="expense",column=expense?"expense_id":"supplier_entry_id",table=expense?"preview_expenses":"preview_supplier_entries";
  const result=await db.query(`WITH added AS (INSERT INTO preview_finance_documents(id,${column},bytes,mime)
   SELECT $1,id,$3,$4 FROM ${table} WHERE id=$2 AND voided_at IS NULL ${expense?"":"AND kind='invoice'"} ON CONFLICT DO NOTHING RETURNING id)
   INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id) SELECT $5,'finance.evidence_added','finance_document',id FROM added`,[randomUUID(),d.target,bytes,d.mime,admin.id]);
  if(!result.rowCount)return reply.code(409).send({message:"Record is unavailable or already has evidence."});return {saved:true};
 });
 app.get("/admin/operations/document/:id",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(!allowed(admin.role))return reply.code(403).send();
  const id=z.object({id:z.uuid()}).safeParse(req.params);if(!id.success)return reply.code(400).send();
  const file=(await db.query("SELECT bytes,mime FROM preview_finance_documents WHERE id=$1",[id.data.id])).rows[0];
  if(!file)return reply.code(404).send();
  const ext=file.mime==="application/pdf"?"pdf":file.mime==="image/jpeg"?"jpg":"png";
  return reply.header("Cache-Control","no-store").header("X-Content-Type-Options","nosniff").header("Content-Disposition",'attachment; filename="wa-preview-evidence.'+ext+'"').type(file.mime).send(file.bytes);
 });
 app.post("/admin/operations/match",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(admin.role!=="owner")return reply.code(403).send();
  const p=z.object({payment:z.uuid(),reference:z.string().trim().min(3).max(100),amountMinor:z.number().int().positive().max(100000000000),statementDate:z.iso.date()}).safeParse(req.body);
  if(!p.success)return reply.code(400).send({message:"Enter a synthetic statement reference, amount and date."});
  const d=p.data;
  const r=await db.query(`WITH matched AS (INSERT INTO preview_bank_matches(payment_id,reference,amount_minor,statement_date,matched_by)
   SELECT p.id,$2,p.amount_minor,$4,$5 FROM payments p JOIN orders o ON o.id=p.order_id WHERE ${eligible} AND p.id=$1 AND p.amount_minor=$3 AND $4::date<=(now() AT TIME ZONE 'Asia/Karachi')::date ON CONFLICT DO NOTHING RETURNING payment_id)
   INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id) SELECT $5,'finance.simulated_match','payment',payment_id FROM matched`,[d.payment,d.reference.toUpperCase(),d.amountMinor,d.statementDate,admin.id]);
  if(!r.rowCount)return reply.code(409).send({message:"Duplicate, unavailable payment, future date or amount discrepancy. No records changed."});return {saved:true};
 });
 app.get("/admin/operations/insights",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(!allowed(admin.role))return reply.code(403).send();
  const [products,returns,trends]=await Promise.all([
   db.query(`WITH stock AS (SELECT product_id,sum(stock_on_hand-reserved_quantity) AS available,sum(greatest(0,low_stock_threshold-stock_on_hand+reserved_quantity)) AS shortage FROM product_variants WHERE is_active GROUP BY product_id),
    sold AS (SELECT i.product_id,sum(i.quantity)::int AS units,sum(i.line_total_minor) AS gross,sum(i.quantity*i.unit_cost_minor) AS cost,count(*) FILTER(WHERE i.unit_cost_minor IS NULL)::int AS unknown
     FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR' AND o.delivered_at>=now()-interval '30 days' AND NOT EXISTS(SELECT FROM order_return_requests r WHERE r.replacement_order_id=o.id) GROUP BY i.product_id),
    movement AS (SELECT v.product_id,max(m.recorded_at) AS latest FROM stock_movements m JOIN product_variants v ON v.id=m.variant_id WHERE m.on_hand_delta<>0 GROUP BY v.product_id)
    SELECT p.name,s.available,s.shortage,coalesce(d.units,0) AS units,d.gross,CASE WHEN d.unknown=0 THEN d.gross-d.cost END AS gross_before_adjustments,m.latest
    FROM catalog_products p JOIN stock s ON s.product_id=p.id LEFT JOIN sold d ON d.product_id=p.id::text LEFT JOIN movement m ON m.product_id=p.id WHERE p.is_active ORDER BY units DESC,p.name LIMIT 100`),
   db.query("SELECT kind,status,count(*)::int AS requests FROM order_return_requests GROUP BY kind,status ORDER BY kind,status"),
   db.query("SELECT day::text, count(*)::int AS purchases, sum(merchandise-refunded) AS net_merchandise FROM preview_purchases WHERE day>=(now() AT TIME ZONE 'Asia/Karachi')::date-29 GROUP BY day ORDER BY day")
  ]);return {products:products.rows,returns:returns.rows,trends:trends.rows};
 });
}
