import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";
import { requireCustomer } from "./account.js";

const preferences=z.strictObject({active:z.boolean(),wishlist:z.boolean(),checkout:z.boolean(),restock:z.boolean(),followup:z.boolean(),
  revision:z.number().int().nonnegative()});
const campaign=z.object({id:z.uuid(),revision:z.number().int().nonnegative(),title:z.string().trim().min(2).max(65),
  banner:z.string().trim().min(3).max(140),collection:z.enum(["All","Men","Women","Unisex"]),
  product:z.uuid().nullable(),code:z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,32}$/).nullable(),
  starts:z.iso.date(),ends:z.iso.date(),enabled:z.boolean()}).refine(r=>r.starts<=r.ends);
const range=z.object({from:z.iso.date(),to:z.iso.date()}).refine(d=>d.from<=d.to);
const today="(now() AT TIME ZONE 'Asia/Karachi')::date";
const fields="status='active' AS active,wishlist,restock,checkout,followup,revision";

export async function marketingRoutes(app:FastifyInstance){
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store");});
  app.get("/account/preferences",async(request,reply)=>{
    const id=await requireCustomer(request,reply);
    if(!id)return;
    const {rows}=await db.query(`SELECT ${fields} FROM newsletter_subscribers n
      WHERE email_normalized=(SELECT email_normalized FROM customers WHERE id=$1)`,[id]);
    return rows[0]??{active:false,wishlist:false,restock:false,checkout:false,followup:false,revision:0};
  });
  app.put("/account/preferences",async(request,reply)=>{
    const id=await requireCustomer(request,reply);
    if(!id)return;
    const parsed=preferences.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Review your choices."});
    const d=parsed.data;
    const params=[id,d.active?"active":"unsubscribed",d.active&&d.wishlist,d.active&&d.restock,d.active&&d.checkout,d.active&&d.followup];
    const {rows}=d.revision?await db.query(`UPDATE newsletter_subscribers SET status=$2,wishlist=$3,restock=$4,checkout=$5,followup=$6,
      revision=revision+1,updated_at=now(),source='circle',unsubscribe_hash=NULL,
      consented_at=CASE WHEN $2='active' THEN now() ELSE consented_at END
      WHERE email_normalized=(SELECT email_normalized FROM customers WHERE id=$1) AND revision=$7 RETURNING ${fields}`,[...params,d.revision]):
      await db.query(`INSERT INTO newsletter_subscribers(email,email_normalized,consented_at,source,status,wishlist,restock,checkout,followup)
        SELECT email,email_normalized,now(),'circle',$2,$3,$4,$5,$6 FROM customers WHERE id=$1
        ON CONFLICT DO NOTHING RETURNING ${fields}`,params);
    if(!rows.length)return reply.code(409).send({message:"Preferences changed. Reopen Updates to review them."});
    return rows[0];
  });
  app.post("/newsletter/unsubscribe",{config:{rateLimit:{max:10,timeWindow:"1 minute"}}},async(request,reply)=>{
    const token=z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).safeParse(request.body);
    if(!token.success)return reply.code(400).send({message:"Check your subscription reference."});
    await db.query(`UPDATE newsletter_subscribers SET status='unsubscribed',source='storefront',updated_at=now(),unsubscribe_hash=NULL,
      wishlist=false,restock=false,checkout=false,followup=false,revision=revision+1 WHERE unsubscribe_hash=$1`,
      [createHash("sha256").update(token.data.token).digest("hex")]);
    return {message:"Any subscription linked to this signup has been removed."};
  });
  app.post("/account/checkout-interest",{config:{rateLimit:{max:20,timeWindow:"1 minute"}}},async(request,reply)=>{
    const id=await requireCustomer(request,reply);
    if(!id)return;
    // One timestamp, no bag contents, tracking cookies, addresses or guest identity.
    await db.query(`WITH consent AS (SELECT c.id FROM customers c JOIN newsletter_subscribers n USING(email_normalized)
      WHERE c.id=$1 AND n.status='active' AND n.checkout FOR SHARE OF n)
      INSERT INTO preview_checkout_interest(customer_id) SELECT id FROM consent
      ON CONFLICT(customer_id) DO UPDATE SET opened_at=now()`,[id]);
    return reply.code(204).send();
  });
  app.post("/admin/customers/:customerId/notes",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Management access required."});
    const key=z.object({customerId:z.uuid()}).safeParse(request.params);
    const input=z.object({id:z.uuid(),note:z.string().trim().min(3).max(400)}).safeParse(request.body);
    if(!key.success||!input.success)return reply.code(400).send({message:"Enter a note of 3–400 characters."});
    const saved=await db.query(`INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,reason)
      SELECT $1,$2,'customer.note','customer',id,$3 FROM customers WHERE id=$4 ON CONFLICT DO NOTHING`,
      [input.data.id,admin.id,input.data.note,key.data.customerId]);
    if(!saved.rowCount)return reply.code(409).send({message:"Note already recorded or account unavailable."});
    return reply.code(201).send({saved:true});
  });
  app.put("/admin/marketing/campaign",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(admin.role!=="owner")return reply.code(403).send({message:"Only the owner can schedule campaigns."});
    const parsed=campaign.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({message:"Check the campaign title, banner and dates."});
    const d=parsed.data;
    const values=[d.id,d.title,d.banner,d.starts,d.ends,d.enabled,d.collection,d.product,d.code,d.revision];
    try{
      const result=await db.query(`WITH valid AS (SELECT 1 WHERE ($8::uuid IS NULL OR EXISTS
          (SELECT FROM catalog_products WHERE id=$8 AND is_active AND ($7='All' OR category=$7)))
          AND ($9::text IS NULL OR EXISTS(SELECT FROM preview_discounts WHERE code=$9
           AND (NOT $6 OR (enabled AND starts<=$4::date AND ends>=$5::date AND uses<max_uses))))),
        created AS (INSERT INTO preview_campaigns(id,title,banner,starts,ends,enabled,collection,product_id,code)
          SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9 FROM valid WHERE $10::int=0 ON CONFLICT(id) DO NOTHING RETURNING id),
        edited AS (UPDATE preview_campaigns SET title=$2,banner=$3,starts=$4,ends=$5,enabled=$6,collection=$7,product_id=$8,code=$9,revision=revision+1
          WHERE id=$1 AND revision=$10 AND (EXISTS(SELECT FROM valid) OR NOT $6)
          AND (code IS NOT DISTINCT FROM $9 OR NOT EXISTS(SELECT FROM orders WHERE campaign_id=$1)) RETURNING id)
        INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata)
          SELECT $11,'marketing.campaign','campaign',id,$2,$12 FROM (SELECT id FROM created UNION ALL SELECT id FROM edited) saved`,
        [...values,admin.id,JSON.stringify(d)]);
      if(!result.rowCount)return reply.code(409).send({message:"Check the published product, collection and code validity or reload. Used campaigns keep their code."});
      return {saved:true};
    }catch(error){
      if(["23P01","23503","23505","40P01"].includes((error as {code:string}).code??""))
        return reply.code(409).send({message:"Check for an overlapping campaign or unavailable reference."});
      throw error;
    }
  });
  app.get("/admin/marketing",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Management access required."});
    const dates=range.safeParse(request.query);
    if(!dates.success)return reply.code(400).send({message:"Choose valid dates in order."});
    return marketingReport(dates.data.from,dates.data.to,admin.role==="owner");
  });
}

async function marketingReport(from:string,to:string,owner:boolean){
  const c=await db.connect();
  try{
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const period=[from,to];
    const selected="SELECT * FROM preview_purchases WHERE day BETWEEN $1::date AND $2::date";
    const stats=`count(p.id)::int AS orders,COALESCE(sum(p.merchandise),0)::text AS sales,COALESCE(sum(p.discount_minor),0)::text AS savings`;
    const summary=(await c.query(`WITH current_sales AS (${selected}),
      prior AS (SELECT DISTINCT customer_id FROM preview_purchases
        WHERE customer_id IS NOT NULL AND day >= $1::date-($2::date-$1::date+1) AND day<$1::date)
      SELECT ${stats},COALESCE(round(avg(p.merchandise)),0)::text AS average,
        count(DISTINCT p.customer_id) FILTER(WHERE m.first_day>=$1)::int AS new_buyers,
        count(DISTINCT p.customer_id) FILTER(WHERE m.first_day<$1)::int AS returning,
        count(*) FILTER(WHERE p.customer_id IS NULL)::int AS guests,
        (SELECT count(*)::int FROM prior) AS previous,count(DISTINCT prior.customer_id)::int AS retained
      FROM current_sales p LEFT JOIN preview_customer_metrics m ON m.id=p.customer_id LEFT JOIN prior ON prior.customer_id=p.customer_id`,period)).rows[0];
    const trend=await c.query(`SELECT to_char(day,'YYYY-MM') AS month,${stats} FROM (${selected}) p GROUP BY 1 ORDER BY 1 DESC`,period);
    const categories=await c.query(`SELECT COALESCE(i.category_snapshot,'Unrecorded') AS category,sum(i.quantity)::int AS units,
      sum(i.line_total_minor-coalesce(i.promotion_minor,0))::text AS sales FROM (${selected}) p
      JOIN order_items i ON i.order_id=p.id GROUP BY 1 ORDER BY units DESC,1`,period);
    const codes=await c.query(`SELECT d.code,d.uses,d.max_uses,d.enabled,d.starts::text,d.ends::text,${stats}
      FROM preview_discounts d LEFT JOIN (${selected}) p ON p.discount_code=d.code GROUP BY d.code ORDER BY d.code`,period);
    const campaigns=await c.query(`SELECT a.*,a.starts::text,a.ends::text,${stats},
      CASE WHEN NOT a.enabled THEN 'Draft' WHEN a.starts>${today} THEN 'Scheduled' WHEN a.ends<${today} THEN 'Ended'
        WHEN a.code IS NOT NULL AND NOT EXISTS(SELECT FROM preview_discounts d WHERE d.code=a.code AND d.enabled AND d.uses<d.max_uses
          AND ${today} BETWEEN d.starts AND d.ends) THEN 'Code unavailable' ELSE 'Active' END AS state
      FROM preview_campaigns a LEFT JOIN (${selected}) p ON p.campaign_id=a.id GROUP BY a.id ORDER BY a.starts DESC`,period);
    const audience=await c.query(`SELECT segment,count(*)::int AS buyers FROM preview_customer_metrics GROUP BY segment`);
    const wishes=await c.query(`SELECT p.name,count(*)::int AS saves FROM customer_wishlist w JOIN catalog_products p ON p.id=w.product_id
      GROUP BY p.id ORDER BY saves DESC,p.name LIMIT 10`);
    const reminders=await c.query(`WITH members AS (
      SELECT c.id,n.checkout,n.wishlist,n.restock,n.followup,n.consented_at
      FROM customers c JOIN newsletter_subscribers n USING(email_normalized)
      WHERE c.status='active' AND n.status='active')
      SELECT (SELECT count(*)::int FROM newsletter_subscribers WHERE status='active') AS subscribers,
       count(*) FILTER(WHERE m.wishlist AND EXISTS(SELECT FROM customer_wishlist w JOIN catalog_products p ON p.id=w.product_id
        WHERE w.customer_id=m.id AND p.is_active AND EXISTS(SELECT FROM product_variants v WHERE v.product_id=p.id AND v.is_active
          AND v.stock_on_hand>v.reserved_quantity)))::int AS wishlist,
       count(*) FILTER(WHERE m.restock AND EXISTS(SELECT FROM customer_wishlist w JOIN catalog_products p ON p.id=w.product_id
         JOIN product_variants v ON v.product_id=p.id JOIN stock_movements s ON s.variant_id=v.id
         WHERE w.customer_id=m.id AND p.is_active AND v.is_active AND v.stock_on_hand>v.reserved_quantity AND s.on_hand>s.reserved
           AND s.on_hand-s.reserved<=s.on_hand_delta-s.reserved_delta AND s.recorded_at>greatest(w.created_at,m.consented_at,now()-interval '7 days')))::int AS restock,
       count(*) FILTER(WHERE m.checkout AND i.opened_at BETWEEN now()-interval '7 days' AND now()-interval '1 hour'
         AND NOT EXISTS(SELECT FROM orders WHERE customer_id=m.id AND placed_at>=i.opened_at))::int AS checkout,
       count(*) FILTER(WHERE m.followup AND EXISTS(SELECT FROM preview_purchases p WHERE p.customer_id=m.id
         AND p.delivered_at>=greatest(now()-interval '30 days',m.consented_at) AND NOT EXISTS
         (SELECT FROM order_return_requests r WHERE r.order_id=p.id)))::int AS followup,
       (SELECT count(*)::int FROM support_tickets t WHERE status='open' AND updated_at<now()-interval '24 hours'
         AND (SELECT author FROM support_messages WHERE ticket_id=t.id ORDER BY id DESC LIMIT 1)='customer') AS overdue
      FROM members m LEFT JOIN preview_checkout_interest i ON i.customer_id=m.id`);
    const products=owner?(await c.query("SELECT id,name,category FROM catalog_products WHERE is_active ORDER BY name")).rows:[];
    await c.query("COMMIT");
    return {summary,trend:trend.rows,categories:categories.rows,codes:codes.rows,campaigns:campaigns.rows,
      audience:audience.rows,wishes:wishes.rows,reminders:reminders.rows[0],products};
  }catch(error){await c.query("ROLLBACK").catch(()=>{});throw error;}
  finally{c.release();}
}

export async function purgeCheckoutInterest(){
  return db.query(`DELETE FROM preview_checkout_interest i WHERE opened_at<now()-interval '7 days'
    OR NOT EXISTS(SELECT FROM customers c JOIN newsletter_subscribers n USING(email_normalized)
      WHERE c.id=i.customer_id AND c.status='active' AND n.status='active' AND n.checkout)
    OR EXISTS(SELECT FROM orders o WHERE o.customer_id=i.customer_id AND o.placed_at>=i.opened_at)`);
}
