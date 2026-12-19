import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const amount=z.number().int().min(0).max(100_000_000);
const revision=z.number().int().nonnegative();
const regions=new Set(['punjab', 'sindh', 'khyber pakhtunkhwa', 'balochistan', 'islamabad capital territory', 'azad jammu and kashmir', 'gilgit-baltistan']);
const zone=z.object({region:z.string().trim().toLowerCase().refine(value=>regions.has(value)),fee:amount,
  freeFrom:amount.nullable(),eta:z.string().trim().max(80),enabled:z.boolean(),revision});
const discount=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,32}$/),
  kind:z.enum(["fixed","percent"]),amount:amount.positive(),minimum:amount,starts:z.iso.date(),ends:z.iso.date(),
  maxUses:z.number().int().min(1).max(1_000_000),collection:z.enum(["Men","Women","Unisex"]).nullable(),
  audience:z.enum(["all","member","first","returning"]).default("all"),perCustomer:z.number().int().min(1).max(1000000).nullable().default(null),
  productIds:z.array(z.uuid()).max(100),enabled:z.boolean(),revision
}).refine(x=>x.starts<=x.ends && (x.kind!=="percent"||x.amount<=10000));
export class QuoteConflict extends Error {}
type Line={id:string;product_id:string;category:string;value:number};
export async function calculateQuote(client:PoolClient,region:string,code:string,lines:Line[],lock:boolean,customer:string|null=null){
  const subtotal=lines.reduce((sum,line)=>sum+line.value,0);
  if (!regions.has(region.trim().toLowerCase())) {
    const active=await client.query("SELECT 1 FROM preview_delivery_zones WHERE enabled LIMIT 1");
    if(active.rowCount)throw new QuoteConflict("Choose your delivery province or region to calculate shipping.");
  }
  const {rows:[delivery]}=await client.query("SELECT * FROM preview_delivery_zones WHERE region=lower(trim($1)) AND enabled"+(lock?" FOR SHARE":""),[region]);
  let savings=0;
  const allocations=new Map<string,number>();
  if(code){
    const {rows:[rule]}=await client.query(`SELECT * FROM preview_discounts WHERE code=$1 AND enabled AND uses<max_uses
      AND (now() AT TIME ZONE 'Asia/Karachi')::date BETWEEN starts AND ends`+(lock?" FOR UPDATE":""),[code]);
    if(!rule || subtotal<rule.minimum)throw new QuoteConflict("This code is unavailable for this bag.");
    if(rule.audience!=="all"||rule.per_customer){
      if(!customer)throw new QuoteConflict("Sign in to WA Circle and use your account email for this code.");
      // Order placement holds the rule lock. A subsequent count sees the last committed redemption.
      const {rows:[history]}=await client.query(`SELECT
        EXISTS(SELECT FROM preview_purchases WHERE customer_id=$1) AS returning,
        (SELECT count(*)::int FROM orders WHERE customer_id=$1 AND discount_code=$2) AS used`,[customer,code]);
      if((rule.per_customer && history.used>=rule.per_customer)||(rule.audience==="first"&&history.returning)||
        (rule.audience==="returning"&&!history.returning))throw new QuoteConflict("This code is unavailable for this account.");
    }
    const eligible=lines.filter(line=>(!rule.collection||rule.collection===line.category)&&
      (!rule.product_ids.length||rule.product_ids.includes(line.product_id))).sort((a,b)=>a.id.localeCompare(b.id));
    const base=eligible.reduce((sum,line)=>sum+line.value,0);
    savings=rule.kind==="fixed"?Math.min(base,rule.amount):Math.min(base,Number(BigInt(base)*BigInt(rule.amount)/10000n));
    if(!savings)throw new QuoteConflict("This code does not apply to the selected pieces.");
    let running=0,allocated=0;
    for(const line of eligible){
      running+=line.value;
      const next=Number(BigInt(savings)*BigInt(running)/BigInt(base));
      allocations.set(line.id,next-allocated);
      allocated=next;
    }
  }
  const shipping=delivery && (delivery.free_from==null||subtotal-savings<delivery.free_from)?delivery.fee:0;
  return {shipping,discount:savings,eta:String(delivery?.eta??""),allocations};
}
export async function commercialRoutes(app:FastifyInstance){
  app.get("/admin/commercial",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(admin.role!=="owner")return reply.code(403).send({message:"Only the owner can manage commercial rules."});
    const [zones,discounts]=await Promise.all([db.query("SELECT * FROM preview_delivery_zones ORDER BY region"),
      db.query("SELECT *,starts::text,ends::text FROM preview_discounts ORDER BY code")]);
    return {zones:zones.rows,discounts:discounts.rows};
  });
  app.put<{Params:{type:string}}>("/admin/commercial/:type",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(admin.role!=="owner")return reply.code(403).send({message:"Only the owner can manage commercial rules."});
    const isZone=request.params.type==="zone";
    if(!isZone&&request.params.type!=="discount")return reply.code(404).send();
    const parsed=(isZone?zone:discount).safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Check the rule values, dates and limits."});
    const data=parsed.data;
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      let saved;
      if("region" in data){
        const values=[data.region,data.fee,data.freeFrom,data.eta,data.enabled];
        saved=data.revision?await client.query("UPDATE preview_delivery_zones SET fee=$2,free_from=$3,eta=$4,enabled=$5,revision=revision+1 WHERE region=$1 AND revision=$6", [...values,data.revision]):
          await client.query("INSERT INTO preview_delivery_zones(region,fee,free_from,eta,enabled) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",values);
      }else{
        const values=[data.code,data.kind,data.amount,data.minimum,data.starts,data.ends,data.maxUses,data.collection,data.productIds,data.enabled,data.audience,data.audience==="first"?1:data.perCustomer];
        saved=data.revision?await client.query(`UPDATE preview_discounts SET kind=$2,amount=$3,minimum=$4,starts=$5,ends=$6,max_uses=$7,collection=$8,product_ids=$9,enabled=$10,audience=$11,per_customer=$12,revision=revision+1
          WHERE code=$1 AND revision=$13 AND uses<=$7`,[...values,data.revision]):
          await client.query(`INSERT INTO preview_discounts(code,kind,amount,minimum,starts,ends,max_uses,collection,product_ids,enabled,audience,per_customer)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,values);
      }
      if(!saved.rowCount)throw new QuoteConflict("Reload the rule. Its name, revision or redemption count conflicts with this change.");
      await client.query("INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,reason,metadata) VALUES ($1,'commercial.rule_saved',$2,$3,$4)",
        [admin.id,request.params.type,"Owner saved preview settings",data]);
      await client.query("COMMIT");
      return {saved:true};
    }catch(error){await client.query("ROLLBACK");if(error instanceof QuoteConflict)return reply.code(409).send({message:error.message});throw error;}
    finally{client.release();}
  });
  app.post("/checkout/quote",async(request,reply)=>{
    const parsed=z.object({region:z.string().trim().max(100),code:z.string().trim().toUpperCase().max(32),
      items:z.array(z.object({variantId:z.uuid(),quantity:z.number().int().min(1).max(10)})).min(1).max(20)}).safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Check your bag and delivery region."});
    const {region,code,items}=parsed.data;
    const client=await db.connect();
    try{
      const {rows}=await client.query<{id:string;product_id:string;category:string;price:string;available:number}>(`SELECT v.id,p.id AS product_id,p.category,COALESCE(v.price_minor,p.price_minor) AS price,
        v.stock_on_hand-v.reserved_quantity AS available
        FROM product_variants v JOIN catalog_products p ON p.id=v.product_id
        WHERE p.is_active AND v.is_active AND p.currency='PKR' AND v.id=ANY($1::uuid[])`,[items.map(i=>i.variantId)]);
      if(rows.length!==items.length)throw new QuoteConflict("Review the available pieces in your bag.");
      // A quote is advisory, not a reservation. Reject a stale or oversize bag
      // here, then checkout still revalidates under transactional stock locks.
      const quantities=new Map(items.map(item=>[item.variantId,item.quantity]));
      if(rows.some(row=>row.available<quantities.get(row.id)!))
        throw new QuoteConflict("One or more selected sizes or quantities are no longer available. Review your bag before checkout.");
      const lines=rows.map(row=>({id:row.id,product_id:row.product_id,category:row.category,value:Number(row.price)*quantities.get(row.id)!}));
      if(lines.some(line=>!Number.isSafeInteger(line.value)||line.value<0)||lines.reduce((sum,line)=>sum+line.value,0)>2_000_000_000)
        return reply.code(400).send({message:"The bag total is outside the supported order value."});
      const token=request.cookies.wa_customer_session;
      const customer=code&&token?(await client.query(`SELECT s.customer_id FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
        WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND c.status='active'`,
        [createHash("sha256").update(token).digest("hex")])).rows[0]?.customer_id:null;
      const {shipping,discount,eta}=await calculateQuote(client,region,code,lines,false,customer);
      return {shipping,discount,eta};
    }catch(error){if(error instanceof QuoteConflict)return reply.code(409).send({message:error.message});throw error;}
    finally{client.release();}
  });
}
