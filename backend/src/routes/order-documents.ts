import { env } from "../config/env.js";
import type { FastifyInstance, FastifyReply } from "fastify";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";
import { requireAdmin } from "./admin.js";

const entities: Record<string,string> = { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" };
const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => entities[char]!);

async function download(reply: FastifyReply, number: string, customerId: string | null, packing: boolean) {
  if (!/^WA[AT]-[A-Z0-9-]{3,60}$/.test(number)) return reply.code(404).send({ message:"Order not found." });
  const result = await db.query(
    `SELECT o.order_number,o.placed_at,o.status,o.payment_status,o.currency,o.subtotal_minor,o.discount_minor,
       o.delivery_estimate,o.store_credit_minor,o.tax_minor,o.shipping_minor,o.total_minor,o.shipping_address_snapshot,o.guest_email,o.courier_name,o.tracking_number,
       (SELECT jsonb_agg(jsonb_build_object('name',i.product_name_snapshot,'sku',i.sku_snapshot,
         'colour',i.color_snapshot,'size',i.size_snapshot,'quantity',i.quantity,'line',i.line_total_minor)
         ORDER BY i.id) FROM order_items i WHERE i.order_id=o.id) AS items
     FROM orders o WHERE o.order_number=$1 AND ($2::uuid IS NULL OR o.customer_id=$2)`, [number, customerId],
  );
  const order=result.rows[0];
  if (!order) return reply.code(404).send({ message:"Order not found." });
  const money=(minor: number|string) => escape(new Intl.NumberFormat("en-PK", {style:"currency",currency:order.currency}).format(Number(minor)/100));
  const title=packing?"Packing slip":"Invoice";
  const address=order.shipping_address_snapshot || {};
  const addressLines=[address.recipientName,address.addressLine1,address.addressLine2,address.city,address.region,address.postalCode,address.countryCode].filter(Boolean);
  const rows=order.items.map((item: {name:string;sku:string;colour:string;size:string;quantity:number;line:number}) =>
    '<tr><td>'+escape(item.name)+'<br><small>'+escape(item.sku)+'</small></td><td>'+escape(item.colour)+' / '+escape(item.size)+'</td><td>'+escape(item.quantity)+'</td>'+
    (packing?'':'<td>'+money(item.line)+'</td>')+'</tr>').join("");
  const totals=packing?'':'<dl>'+[
    ["Merchandise",order.subtotal_minor],["Discount",order.discount_minor],["Shipping",order.shipping_minor],
    ["Tax",order.tax_minor],["Store credit applied",order.store_credit_minor],["Order total after credit",order.total_minor],
  ].map(([label,value])=>'<dt>'+escape(label)+'</dt><dd>'+money(value)+'</dd>').join("")+'</dl>';
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+title+' '+escape(number)+'</title><style>body{margin:3em auto;padding:0 1.25em;max-width:48em;font:16px system-ui;color:#231a1e}h1{color:#640a23}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #ddd;padding:.5em}dl{display:grid;grid-template-columns:1fr auto}dd{text-align:right}small{color:#55464b}</style>'+
    '<header>WAQAR AL ANABI · People not trends<h1>'+title+'</h1></header>'+(env.PREVIEW_CHECKOUT_ENABLED?'<p>Preview document · simulated order</p>':'')+'<b>'+escape(number)+'</b><p>'+
    escape(new Intl.DateTimeFormat("en-GB",{dateStyle:"long",timeZone:"Asia/Karachi"}).format(order.placed_at))+' · Order '+escape(order.status)+' · Payment '+escape(order.payment_status)+'</p>'+
    '<h2>Delivery details</h2><p>'+[...addressLines,address.phone && 'Phone: '+address.phone,order.guest_email && 'Email: '+order.guest_email,order.delivery_estimate,order.courier_name && 'Courier: '+order.courier_name,order.tracking_number && 'Tracking: '+order.tracking_number].filter(Boolean).map(escape).join('<br>')+'</p><table><thead><tr><th>Piece / SKU</th><th>Colour / size</th><th>Qty</th>'+
    (packing?'':'<th>Amount</th>')+'</tr></thead><tbody>'+rows+'</tbody></table>'+totals+'</html>';
  return reply.header("Content-Disposition",'attachment; filename="'+number+'-'+(packing?'packing-slip':'invoice')+'.html"')
    .header("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'").type("text/html; charset=utf-8").send(html);
}

export async function orderDocumentRoutes(app: FastifyInstance) {
  app.get<{ Params:{number:string} }>("/account/orders/:number/invoice",async(request,reply)=>{
    const customer=await requireCustomer(request,reply);
    if (customer) return download(reply,request.params.number,customer,false);
  });
  app.get<{ Params:{number:string;document:string} }>("/admin/orders/:number/documents/:document",async(request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if (!admin) return;
    const kind=request.params.document;
    if (kind!=="invoice" && kind!=="packing-slip") return reply.code(404).send({message:"Document not found."});
    return download(reply,request.params.number,null,kind==="packing-slip");
  });
}
