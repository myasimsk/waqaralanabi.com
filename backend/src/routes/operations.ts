import type {FastifyInstance} from "fastify";
import type {PoolClient} from "pg";
import {z} from "zod";
import {db} from "../db/pool.js";
import {requireAdmin} from "./admin.js";

const definitions={
 stock:["inventory","Stock below threshold"],orders:["orders","Orders awaiting processing"],
 payment:["orders","Payment proofs awaiting review"],packing:["warehouse","Packing or dispatch delayed"],
 delivery:["warehouse","Delivery follow-up"],failed:["warehouse","Failed delivery follow-up"],
 returns:["returns","Return / exchange review due"],refund:["returns","Inspected refunds awaiting settlement"],
 replacement:["returns","Replacement reservation expires soon"],supplier:["finance","Outstanding supplier invoices"],
 campaign:["marketing","Campaign ending soon"],support:["support","Service reply due"],retention:["marketing","Consent-aware checkout reminder candidates"]
} as const;
type Key=keyof typeof definitions;
const permitted=(role:string,view:string)=>["owner","manager"].includes(role)||
 (role==="fulfilment"&&["orders","warehouse","inventory"].includes(view))||
 (role==="support"&&["orders","returns","support"].includes(view));
const management=(role:string)=>["owner","manager"].includes(role);
const countsSQL=`WITH rule AS (SELECT key,hours FROM preview_operation_rules),
 age AS (SELECT key,now()-hours*interval '1 hour' AS cutoff,now()+hours*interval '1 hour' AS future FROM rule)
 SELECT
 (SELECT count(*) FROM product_variants v JOIN catalog_products p ON p.id=v.product_id WHERE p.is_active AND v.is_active AND v.stock_on_hand-v.reserved_quantity<=v.low_stock_threshold)::int AS stock,
 (SELECT count(*) FROM orders WHERE order_number LIKE 'WAT-%' AND status='confirmed' AND updated_at<=(SELECT cutoff FROM age WHERE key='orders'))::int AS orders,
 (SELECT count(*) FROM bank_transfer_proofs b JOIN orders o ON o.id=b.order_id WHERE b.review_status='pending' AND o.status='pending_payment' AND b.uploaded_at<=(SELECT cutoff FROM age WHERE key='payment'))::int AS payment,
 (SELECT count(*) FROM orders WHERE order_number LIKE 'WAT-%' AND status='processing' AND updated_at<=(SELECT cutoff FROM age WHERE key='packing'))::int AS packing,
 (SELECT count(*) FROM orders WHERE order_number LIKE 'WAT-%' AND status='shipped' AND warehouse_stage IS NULL AND shipped_at<=(SELECT cutoff FROM age WHERE key='delivery'))::int AS delivery,
 (SELECT count(*) FROM orders WHERE order_number LIKE 'WAT-%' AND warehouse_stage IN ('failed_attempt','returning','review') AND updated_at<=(SELECT cutoff FROM age WHERE key='failed'))::int AS failed,
 (SELECT count(*) FROM order_return_requests WHERE status='requested' AND created_at<=(SELECT cutoff FROM age WHERE key='returns'))::int AS returns,
 (SELECT count(*) FROM order_return_requests WHERE kind='refund' AND status='received' AND inspection_passed AND inspected_at<=(SELECT cutoff FROM age WHERE key='refund'))::int AS refund,
 (SELECT count(*) FROM order_return_requests WHERE kind='exchange' AND status='approved' AND received_at IS NULL AND replacement_expired_at IS NULL AND replacement_expires_at<=(SELECT future FROM age WHERE key='replacement'))::int AS replacement,
 (SELECT count(*) FROM preview_supplier_balances b WHERE b.balance>0 AND EXISTS(SELECT FROM preview_supplier_entries e WHERE e.purchase_id=b.id AND e.kind='invoice' AND e.voided_at IS NULL AND e.recorded_at<=(SELECT cutoff FROM age WHERE key='supplier')))::int AS supplier,
 (SELECT count(*) FROM preview_campaigns WHERE enabled AND starts <= (now() AT TIME ZONE 'Asia/Karachi')::date AND ends >= (now() AT TIME ZONE 'Asia/Karachi')::date AND ends <= ((SELECT future FROM age WHERE key='campaign') AT TIME ZONE 'Asia/Karachi')::date)::int AS campaign,
 (SELECT count(*) FROM support_tickets t WHERE status='open' AND updated_at<=(SELECT cutoff FROM age WHERE key='support') AND (SELECT author FROM support_messages WHERE ticket_id=t.id ORDER BY created_at DESC,id DESC LIMIT 1)='customer')::int AS support,
 (SELECT count(*) FROM preview_checkout_interest i JOIN customers c ON c.id=i.customer_id JOIN newsletter_subscribers n USING(email_normalized) WHERE c.status='active' AND n.status='active' AND n.checkout AND i.opened_at BETWEEN now()-interval '7 days' AND (SELECT cutoff FROM age WHERE key='retention') AND NOT EXISTS(SELECT FROM orders o WHERE o.customer_id=c.id AND o.placed_at>=i.opened_at))::int AS retention`;

async function counts(c:PoolClient){return (await c.query(countsSQL)).rows[0] as Record<Key,number>;}
export async function scanOperations(actor?:string){
 const c=await db.connect();
 try{
  await c.query("BEGIN");
  if(!(await c.query("SELECT pg_try_advisory_xact_lock(hashtext('wa.preview.operations')) AS locked")).rows[0].locked){await c.query("ROLLBACK");return {state:"busy"};}
  const bucket=(await c.query("SELECT date_trunc('hour',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS b")).rows[0].b;
  const run=await c.query(`INSERT INTO preview_operation_runs(bucket,state,requested_by) VALUES($1,'running',$2)
    ON CONFLICT(bucket) DO UPDATE SET state='running',attempts=preview_operation_runs.attempts+1,requested_by=$2,failure_code=NULL
    WHERE preview_operation_runs.state='failed' RETURNING bucket`,[bucket,actor??null]);
  if(!run.rowCount){await c.query("COMMIT");return {state:"already checked"};}
  if(actor)await c.query("INSERT INTO admin_audit_logs(admin_user_id,action,entity_type) VALUES($1,'operations.scan','operation_run')",[actor]);
  await c.query("SAVEPOINT scan");
  try{
   const result=await counts(c);
   const rules=(await c.query("SELECT key FROM preview_operation_rules WHERE enabled")).rows;
   const snapshot=Object.fromEntries(rules.map(r=>[r.key,result[r.key as Key]]));
   await c.query("UPDATE preview_operation_runs SET state='success',completed_at=now(),counts=$2 WHERE bucket=$1",[bucket,JSON.stringify(snapshot)]);
   await c.query("DELETE FROM preview_operation_runs WHERE bucket<now()-interval '30 days'");
   await c.query("COMMIT");return {state:"success"};
  }catch(error){
   await c.query("ROLLBACK TO scan");
   const code=(error as {code?:string})?.code;
   await c.query("UPDATE preview_operation_runs SET state='failed',completed_at=now(),counts='{}',failure_code=$2 WHERE bucket=$1",[bucket,typeof code==="string"&&/^[0-9A-Z]{5}$/.test(code)?code:"SCAN_ERROR"]);
   await c.query("COMMIT");return {state:"failed"};
  }
 }catch(error){await c.query("ROLLBACK").catch(()=>{});throw error;}finally{c.release();}
}
const uuid=z.uuid();
export async function operationsRoutes(app:FastifyInstance){
 app.get("/admin/operations",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;
  const summary=(req.query as {scope?:string})?.scope==="summary";
  const c=await db.connect();try{
   const result=await counts(c);
   const rules=(await c.query("SELECT * FROM preview_operation_rules ORDER BY key")).rows.filter(r=>permitted(admin.role,definitions[r.key as Key][0])).map(r=>({...r,workspace:definitions[r.key as Key][0],label:definitions[r.key as Key][1],count:result[r.key as Key]}));
   const tasks=summary?[]:(await c.query(`SELECT t.*,a.email AS assigned_email FROM preview_tasks t JOIN admin_users a ON a.id=t.assignee
    WHERE ($1 OR assignee=$2) ORDER BY completed_at NULLS FIRST,due_at LIMIT 100`,[management(admin.role),admin.id])).rows.filter(t=>permitted(admin.role,t.workspace));
   const taskScope=["orders","warehouse","inventory","returns","support","finance","marketing"].filter(view=>permitted(admin.role,view));
   const today=(await c.query(`SELECT (SELECT count(*)::int FROM orders WHERE order_number LIKE 'WAT-%' AND (placed_at AT TIME ZONE 'Asia/Karachi')::date=(now() AT TIME ZONE 'Asia/Karachi')::date) AS orders,
    (SELECT count(*)::int FROM orders WHERE order_number LIKE 'WAT-%' AND status='processing') AS packing,
    (SELECT count(*)::int FROM orders WHERE order_number LIKE 'WAT-%' AND status='pending_payment') AS pending,
    (SELECT count(*)::int FROM preview_tasks WHERE completed_at IS NULL AND due_at<=now() AND ($1 OR assignee=$2) AND workspace=ANY($3::text[])) AS overdue_tasks`,[management(admin.role),admin.id,taskScope])).rows[0];
   if(management(admin.role)){
    const finance=(await c.query(`SELECT coalesce(sum(amount) FILTER(WHERE metric='merchandise'),0)-coalesce(sum(amount) FILTER(WHERE metric='discounts'),0)+coalesce(sum(amount) FILTER(WHERE metric='shipping'),0)-coalesce(sum(amount) FILTER(WHERE metric='returned'),0) AS sales,
     coalesce(sum(amount) FILTER(WHERE metric LIKE 'expense_%'),0) AS expenses,
     (SELECT coalesce(sum(balance),0) FROM preview_supplier_balances) AS supplier
     FROM preview_finance_events WHERE day=(now() AT TIME ZONE 'Asia/Karachi')::date`)).rows[0];
    Object.assign(today,finance);
   }
   return {today,rules,tasks,staff:!summary&&management(admin.role)?(await c.query("SELECT id,email,role FROM admin_users WHERE is_active ORDER BY email")).rows:[],
    history:!summary&&management(admin.role)?(await c.query("SELECT * FROM preview_operation_runs ORDER BY bucket DESC LIMIT 24")).rows:[]};
  }finally{c.release();}
 });
 app.patch("/admin/operations/rule",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(admin.role!=="owner")return reply.code(403).send();
  const p=z.object({key:z.enum(Object.keys(definitions) as [Key,...Key[]]),enabled:z.boolean(),hours:z.number().int().min(1).max(2160),revision:z.number().int().positive()}).safeParse(req.body);
  if(!p.success)return reply.code(400).send({message:"Check rule and reminder window."});
  const d=p.data;
  const saved=await db.query(`WITH changed AS (UPDATE preview_operation_rules SET enabled=$2,hours=$3,revision=revision+1 WHERE key=$1 AND revision=$4 RETURNING *)
   INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,reason,metadata) SELECT $5,'operations.rule','operation_rule',key,to_jsonb(changed) FROM changed`,[d.key,d.enabled,d.hours,d.revision,admin.id]);
  if(!saved.rowCount)return reply.code(409).send({message:"Reload the rule."});return {saved:true};
 });
 app.post("/admin/operations/scan",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(!management(admin.role))return reply.code(403).send();
  return scanOperations(admin.id);
 });
 app.post("/admin/operations/task",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;if(!management(admin.role))return reply.code(403).send();
  const p=z.object({id:uuid,workspace:z.enum(["orders","warehouse","inventory","returns","support","finance","marketing"]),reference:z.string().trim().min(2).max(100),note:z.string().trim().min(3).max(500),assignee:uuid,due:z.iso.datetime({offset:true})}).safeParse(req.body);
  if(!p.success)return reply.code(400).send({message:"Check task details."});
  const d=p.data;const staff=(await db.query("SELECT role FROM admin_users WHERE id=$1 AND is_active",[d.assignee])).rows[0];
  if(!staff||!permitted(staff.role,d.workspace)||(d.workspace==="finance"&&admin.role!=="owner"))return reply.code(403).send({message:"Assignment requires workspace access."});
  const saved=await db.query(`WITH changed AS (INSERT INTO preview_tasks(id,workspace,reference,note,assignee,assigned_by,due_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id)
   INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id) SELECT $6,'operations.assigned','task',id FROM changed`,[d.id,d.workspace,d.reference,d.note,d.assignee,admin.id,d.due]);
  if(!saved.rowCount)return reply.code(409).send({message:"Task already recorded."});return {saved:true};
 });
 app.patch("/admin/operations/task/:id",async(req,reply)=>{
  const admin=await requireAdmin(req,reply);if(!admin)return;
  const id=z.object({id:uuid}).safeParse(req.params),p=z.object({note:z.string().trim().min(3).max(500)}).safeParse(req.body);
  if(!id.success||!p.success)return reply.code(400).send();
  const row=(await db.query("SELECT workspace,assignee FROM preview_tasks WHERE id=$1",[id.data.id])).rows[0];
  if(!row||!permitted(admin.role,row.workspace)||(!management(admin.role)&&row.assignee!==admin.id))return reply.code(403).send();
  const saved=await db.query(`WITH changed AS (UPDATE preview_tasks SET completed_at=now(),completion_note=$2 WHERE id=$1 AND completed_at IS NULL RETURNING id)
   INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason) SELECT $3,'operations.completed','task',id,$2 FROM changed`,[id.data.id,p.data.note,admin.id]);
  if(!saved.rowCount)return reply.code(409).send({message:"Task already completed."});return {saved:true};
 });
}
