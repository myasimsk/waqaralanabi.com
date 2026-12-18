import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const id=z.uuid(), text=(max:number)=>z.string().trim().min(2).max(max);
const reference=text(60).regex(/^[A-Za-z0-9][A-Za-z0-9 ./_-]+$/).transform(s=>s.toUpperCase());
const units=z.number().int().min(1).max(1_000_000);
const note=z.string().trim().min(5).max(400);
const checked=z.array(z.object({id,quantity:units,damaged:z.number().int().nonnegative().default(0)})).min(1).max(100);
const command=z.discriminatedUnion("action",[
  z.object({action:z.literal("supplier"),id,name:text(120),kind:z.enum(["supplier","manufacturer"]),contact:z.string().trim().max(180)}),
  z.object({action:z.literal("purchase"),id,supplier:id,reference,lines:z.array(z.object({
    variant:id,quantity:units,cost:z.number().int().min(0).max(100_000_000)
  })).min(1).max(80)}),
  z.object({action:z.literal("receive"),id,purchase:id,variant:id,quantity:units,damaged:z.number().int().nonnegative(),
    reference,note,expected:z.number().int().nonnegative()}),
  z.object({action:z.literal("close"),id,purchase:id,note}),
  z.object({action:z.literal("store"),id,variant:id,bin:text(80),revision:z.string().regex(/^\d+$/)}),
  z.object({action:z.literal("damage"),id,variant:id,quantity:units,revision:z.string().regex(/^\d+$/),note}),
  z.object({action:z.enum(["pick","pack","fail","retry","rto","inspect"]),id,number:text(64),note,lines:checked.optional()})
]);
type Command=z.infer<typeof command>;
class Conflict extends Error {}
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Conflict(message);}
const reason=async(c:PoolClient,s:string)=>c.query("SELECT set_config('wa.stock_reason',$1,true)",[s]);

async function change(c:PoolClient,d:Command) {
  switch(d.action){
    case "supplier":
      await c.query("INSERT INTO warehouse_suppliers(id,name,kind,contact) VALUES($1,$2,$3,$4)",[d.id,d.name,d.kind,d.contact]);
      return d.id;
    case "purchase":
      check(new Set(d.lines.map(l=>l.variant)).size===d.lines.length,"Combine duplicate SKUs in one line.");
      await c.query("INSERT INTO purchase_orders(id,supplier_id,reference) VALUES($1,$2,$3)",[d.id,d.supplier,d.reference]);
      for(const l of d.lines)await c.query("INSERT INTO purchase_lines(purchase_id,variant_id,quantity,unit_cost_minor) VALUES($1,$2,$3,$4)",[d.id,l.variant,l.quantity,l.cost]);
      return d.id;
    case "close":
    case "receive":{
      const po=(await c.query("SELECT reference FROM purchase_orders WHERE id=$1 AND closed_at IS NULL FOR UPDATE",[d.purchase])).rows[0];
      check(po,"Purchase order is missing or already closed.");
      if(d.action==="close"){
        await c.query("UPDATE purchase_orders SET closed_at=now(),close_reason=$2 WHERE id=$1",[d.purchase,d.note]);
        return d.purchase;
      }
      check(d.damaged<=d.quantity,"Damage exceeds the delivery quantity.");
      const result=await c.query(`UPDATE purchase_lines SET received=received+$3, damaged=damaged+$4
        WHERE purchase_id=$1 AND variant_id=$2 AND received=$5 AND $3<=quantity-received`,
        [d.purchase,d.variant,d.quantity,d.damaged,d.expected]);
      check(result.rowCount,"Receipt exceeds the remaining quantity or the line changed. Refresh and reconcile the delivery.");
      await c.query(`INSERT INTO goods_receipts(id,purchase_id,variant_id,reference,received,damaged,inspection)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[d.id,d.purchase,d.variant,d.reference,d.quantity,d.damaged,d.note]);
      await reason(c,"PO "+po.reference+" · "+d.reference+" · "+d.note);
      await c.query(`UPDATE product_variants SET stock_on_hand=stock_on_hand+$2,damaged_units=damaged_units+$3,updated_at=now()
        WHERE id=$1`,[d.variant,d.quantity-d.damaged,d.damaged]);
      await c.query(`UPDATE purchase_orders SET closed_at=now() WHERE id=$1 AND NOT EXISTS
        (SELECT 1 FROM purchase_lines WHERE purchase_id=$1 AND quantity>received)`,[d.purchase]);
      return d.purchase;
    }
    case "store":
      check((await c.query("UPDATE product_variants SET storage_bin=$2,updated_at=now() WHERE id=$1 AND xmin::text=$3",
        [d.variant,d.bin,d.revision])).rowCount,"Stock record changed. Refresh and try again.");
      return d.variant;
    case "damage":
      await reason(c,"Damage · "+d.note);
      check((await c.query(`UPDATE product_variants SET stock_on_hand=stock_on_hand-$2,damaged_units=damaged_units+$2,updated_at=now()
        WHERE id=$1 AND xmin::text=$3 AND stock_on_hand-reserved_quantity>=$2`,[d.variant,d.quantity,d.revision])).rowCount,
        "Stock changed or units are reserved. Refresh before recording damage.");
      return d.variant;
    default:{
      const order=(await c.query(`SELECT o.id,o.status,o.payment_method,o.payment_status,o.store_credit_minor,o.customer_id,o.warehouse_stage,
        EXISTS(SELECT 1 FROM order_return_requests WHERE replacement_order_id=o.id) AS replacement
        FROM orders o WHERE order_number=$1 AND order_number LIKE 'WAT-%' FOR UPDATE OF o`,[d.number])).rows[0];
      check(order,"Choose a simulated preview order.");
      const stage=order.warehouse_stage||order.status;
      const transitions={
        pick:["processing","picked"],pack:["picked","packed"],fail:["shipped","failed_attempt"],
        retry:["failed_attempt",null],rto:["failed_attempt","returning"],inspect:["returning","returned"]
      } as const;
      const [from,to]=transitions[d.action];
      check(stage===from && order.status===(["pick","pack"].includes(d.action)?"processing":"shipped"),
        "This order has moved. Refresh the queue.");
      const inspect=d.action==="inspect";
      const review=inspect&&(order.payment_method!=="cod"||order.payment_status!=="pending"||Number(order.store_credit_minor)>0||order.replacement);
      if(inspect||d.action==="pick"||d.action==="pack"){
        const items=(await c.query("SELECT id,variant_id,quantity FROM order_items WHERE order_id=$1 ORDER BY variant_id,id",[order.id])).rows;
        const lines=d.lines||[];
        check(items.length&&items.length===lines.length,"Check every item before continuing.");
        await reason(c,"Return to origin · "+d.number);
        for(const item of items){
          const line=lines.find(l=>l.id===item.id);
          check(line&&line.quantity===item.quantity&&line.damaged<=(inspect?item.quantity:0),"Verify the SKU, units and damage for every line.");
          if(inspect){
            check(item.variant_id,"Missing stock reference. Keep this parcel aside for management.");
            await c.query("UPDATE product_variants SET stock_on_hand=stock_on_hand+$2,damaged_units=damaged_units+$3,updated_at=now() WHERE id=$1",
              [item.variant_id,line.quantity-line.damaged,line.damaged]);
          }
        }
      }
      // Only unpaid, uncredited original COD parcels can close without a financial decision.
      if(inspect&&!review){
        check((await c.query("UPDATE payments SET status='failed' WHERE order_id=$1 AND provider='cod' AND status='pending'",[order.id])).rowCount===1,
          "Payment status requires manual reconciliation.");
        await c.query("UPDATE orders SET status='cancelled',payment_status='failed' WHERE id=$1",[order.id]);
      }
      await c.query("UPDATE orders SET warehouse_stage=$2,updated_at=now() WHERE id=$1",[order.id,review?"review":to]);
      if(order.customer_id){
        const event={pick:"Picking items",pack:"Packed",fail:"Delivery attempt unsuccessful",retry:"Delivery retry arranged",rto:"Returning to origin",inspect:"Parcel received back at WA"}[d.action];
        await c.query("INSERT INTO customer_notifications(customer_id,category,summary) VALUES($1,'orders',$2)",[order.customer_id,event+" · "+d.number]);
      }
      return order.id;
    }
  }
}

export async function warehouseRoutes(app:FastifyInstance){
  app.post("/",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    const parsed=command.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Check references, quantities and inspection notes."});
    const d=parsed.data;
    const manager=["owner","manager"].includes(admin.role);
    if(!manager&&!(admin.role==="fulfilment"&&["pick","pack","fail","retry","rto","receive","store"].includes(d.action)))
      return reply.code(403).send({message:"This operation requires management access."});
    const c=await db.connect();
    try{
      await c.query("BEGIN");
      const target=await change(c,d);
      const type="number" in d?"order":"purchase" in d||d.action==="purchase"?"purchase_order":"variant" in d?"product_variant":"supplier";
      const details="contact" in d?{name:d.name,kind:d.kind}:d;
      await c.query(`INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,reason,metadata)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[d.id,admin.id,"warehouse."+d.action,type,target,"note" in d?d.note:d.action,JSON.stringify(details)]);
      await c.query("COMMIT");
      return {saved:true};
    }catch(error){
      await c.query("ROLLBACK").catch(()=>{});
      if(error instanceof Conflict)return reply.code(409).send({message:error.message});
      if(["23505","23503","23514","22003"].includes((error as {code:string}).code))
        return reply.code(409).send({message:"Duplicate reference, unavailable record or invalid quantity. Check saved records before retrying."});
      throw error;
    }finally{c.release();}
  });

  app.get("/",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    const manager=["owner","manager"].includes(admin.role);
    if(!manager&&admin.role!=="fulfilment")return reply.code(403).send({message:"Warehouse access required."});
    const [stock,suppliers,lines,queue,receipts]=await Promise.all([
      db.query(`SELECT v.id,v.xmin::text AS revision,v.sku,p.name,v.colour,v.size,v.storage_bin AS bin,
          v.stock_on_hand AS hand,v.reserved_quantity AS held,v.damaged_units AS damaged,v.low_stock_threshold AS threshold,
          p.is_active AND v.is_active AS active,CASE WHEN $1 THEN v.cost_minor END AS cost,
          coalesce(rt.awaiting,0) AS awaiting,coalesce(rt.received,0) AS returned
        FROM product_variants v JOIN catalog_products p ON p.id=v.product_id
        LEFT JOIN (SELECT i.variant_id,sum(l.quantity)::int AS received,
            sum(l.quantity) FILTER(WHERE r.inspected_at IS NULL)::int AS awaiting
          FROM order_return_items l JOIN order_items i ON i.id=l.order_item_id
          JOIN order_return_requests r ON r.id=l.request_id WHERE r.received_at IS NOT NULL GROUP BY i.variant_id
        ) rt ON rt.variant_id=v.id ORDER BY p.name,v.colour,v.size`,[manager]),
      manager?db.query("SELECT id,name,kind,contact FROM warehouse_suppliers ORDER BY name"):Promise.resolve({rows:[]}),
      db.query(`SELECT o.id,o.reference,o.created_at,o.closed_at,o.close_reason,s.name AS supplier,l.variant_id,v.sku,
        l.quantity,l.received,l.damaged,CASE WHEN $1 THEN l.unit_cost_minor END AS cost
        FROM purchase_orders o JOIN warehouse_suppliers s ON s.id=o.supplier_id JOIN purchase_lines l ON l.purchase_id=o.id
        JOIN product_variants v ON v.id=l.variant_id ORDER BY o.created_at DESC,o.reference,v.sku`,[manager]),
      db.query(`SELECT o.order_number AS number,o.status,o.warehouse_stage AS stage,o.payment_status AS payment,o.placed_at,
        o.courier_name,o.tracking_number,EXISTS(SELECT FROM order_return_requests r
          WHERE r.replacement_order_id=o.id AND r.inspection_passed IS NOT TRUE) AS blocked,
        json_agg(json_build_object('id',i.id,'name',i.product_name_snapshot,'sku',i.sku_snapshot,'size',i.size_snapshot,
          'colour',i.color_snapshot,'quantity',i.quantity,'bin',v.storage_bin) ORDER BY v.storage_bin,i.id) AS lines
        FROM orders o JOIN order_items i ON i.order_id=o.id LEFT JOIN product_variants v ON v.id=i.variant_id
        WHERE o.order_number LIKE 'WAT-%' AND o.status IN ('pending_payment','confirmed','processing','shipped')
        GROUP BY o.id ORDER BY o.placed_at`),
      db.query(`SELECT r.reference,o.reference AS purchase,v.sku,r.received,r.damaged,r.inspection,r.received_at
        FROM goods_receipts r JOIN purchase_orders o ON o.id=r.purchase_id JOIN product_variants v ON v.id=r.variant_id
        ORDER BY r.received_at DESC`)
    ]);
    return {stock:stock.rows,suppliers:suppliers.rows,lines:lines.rows,queue:queue.rows,receipts:receipts.rows};
  });
  app.get("/movements",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Management access required."});
    const parsed=z.object({variant:id.optional(),before:z.string().regex(/^[0-9]{1,18}$/).optional()}).safeParse(request.query);
    if(!parsed.success)return reply.code(400).send({message:"Check the movement filter."});
    const rows=(await db.query(`SELECT * FROM stock_movements WHERE ($1::uuid IS NULL OR variant_id=$1)
      AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT 51`,[parsed.data.variant,parsed.data.before])).rows;
    return {movements:rows.slice(0,50),more:rows.length>50};
  });
}
