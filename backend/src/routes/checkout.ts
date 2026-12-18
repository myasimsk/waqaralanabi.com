import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { env } from "../config/env.js";
import { creditEnabled, lockWallet, recordCredit, reverseOrderCredit } from "./store-credit.js";
import { calculateQuote, QuoteConflict } from "./commercial.js";
import { requireAdmin } from "./admin.js";

const checkoutSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(32),
  addressLine1: z.string().trim().min(5).max(180),
  addressLine2: z.string().trim().max(180).optional().default(""),
  city: z.string().trim().min(2).max(100),
  region: z.string().trim().max(100).optional().default(""),
  postalCode: z.string().trim().max(20).optional().default(""),
  countryCode: z.literal("PK"),
  paymentMethod: z.enum(["cod","bank_transfer","card"]),
  idempotencyKey: z.string().uuid(),
  discountCode:z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,32}$/).optional(),
  expectedShippingMinor:z.number().int().nonnegative().optional(),
  expectedDiscountMinor:z.number().int().nonnegative().optional(),
  useStoreCredit: z.literal(true).optional(),
  expectedSubtotalMinor: z.number().int().nonnegative().max(2_000_000_000).optional(),
  expectedStoreCreditMinor: z.number().int().positive().max(2_000_000_000).optional(),
  previewClaimSecret: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  items: z.array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(10) })).min(1).max(20),
}).refine((value) => new Set(value.items.map((item) => item.variantId)).size === value.items.length, {
  message: "Each product variant must appear only once.",
  path: ["items"],
});

const proofSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(["image/jpeg","image/png","image/webp","application/pdf"]),
  dataBase64: z.string().min(1).max(7_000_000),
  accessToken: z.string().min(32).max(128).optional(),
});

const reviewSchema = z.object({
  decision: z.enum(["approve","reject"]),
  reason: z.string().trim().min(5).max(500),
});

const orderNumber = (preview: boolean) => (preview ? "WAT-" : "WAA-") + new Date().toISOString().slice(0,10).replaceAll("-","") + "-" + randomBytes(5).toString("hex").toUpperCase();
const hash = (value: string) => createHash("sha256").update(value,"utf8").digest("hex");
const safeFileName = (value: string) => value.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120) || "payment-proof";

export async function checkoutRoutes(app: FastifyInstance): Promise<void> {
  app.get("/checkout/config", async () => ({
    previewOrdersEnabled: env.PREVIEW_CHECKOUT_ENABLED,
  }));

  app.post("/checkout/orders", { config: { rateLimit: { max: 8, timeWindow: "15 minutes" } } }, async (request, reply) => {
    const preview = env.PREVIEW_CHECKOUT_ENABLED;
    if (!env.COMMERCE_LAUNCH_READY && !preview) {
      return reply.code(503).send({ error: "COMMERCE_NOT_OPEN", message: "Online ordering is not open yet. Please check back soon." });
    }
    const parsed = checkoutSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error:"INVALID_CHECKOUT", message:"Check your contact, delivery and product details.", details:parsed.error.flatten() });
    const { previewClaimSecret, ...input } = parsed.data;
    const previewClaim = preview ? previewClaimSecret : undefined;
    reply.header("Cache-Control", "no-store");
    if (preview && (input.paymentMethod === "card" || !/^[^@]+@example\.(?:test|invalid)$/i.test(input.email))) {
      return reply.code(400).send({
        error: "PREVIEW_CHECKOUT_ONLY",
        message: "Use a synthetic example.test or example.invalid email and select a simulated payment method.",
      });
    }
    if (input.paymentMethod === "card") return reply.code(503).send({ error:"CARD_GATEWAY_NOT_CONFIGURED", message:"Card payments are coming soon. Please choose cash on delivery or bank transfer." });
    if (!preview && input.paymentMethod === "bank_transfer" && [env.BANK_TRANSFER_ACCOUNT_TITLE, env.BANK_TRANSFER_BANK_NAME, env.BANK_TRANSFER_IBAN, env.BANK_TRANSFER_ACCOUNT_NUMBER, env.BANK_TRANSFER_BRANCH, env.BANK_TRANSFER_CITY].some((value) => !value.trim())) {
      return reply.code(503).send({ error:"BANK_TRANSFER_NOT_CONFIGURED", message:"Bank transfer checkout is temporarily unavailable. Please choose another available payment method." });
    }
    const customerToken = request.cookies["wa_customer_session"];
    let customerId: string | null = null;
    if (customerToken) {
      const customer = await db.query<{customer_id:string}>(
        `SELECT s.customer_id FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
          WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND c.status='active'
            AND ($2::text IS NULL OR lower(c.email)=$2) LIMIT 1`,
        [hash(customerToken), preview ? input.email.toLowerCase() : null],
      );
      customerId = customer.rows[0]?.customer_id ?? null;
    }

    if (input.useStoreCredit && !customerId) {
      return reply.code(409).send({ message: "Store credit requires an eligible signed-in preview account." });
    }
    const client = await db.connect();
    const accessToken = previewClaim ?? randomBytes(32).toString("hex");
    const requestFingerprint = hash(JSON.stringify({
      ...input,
      ...(previewClaim ? { previewClaimSecret: previewClaim } : {}),
      ...(input.useStoreCredit ? { customerId } : {}),
    }));
    try {
      await client.query("BEGIN");
      // Serialize requests sharing a key so simultaneous retries resolve to one order.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [input.idempotencyKey]);
      const prior = await client.query<{order_number:string;status:string;payment_status:string;total_minor:string;shipping_minor:string;discount_minor:string;delivery_estimate:string;subtotal_minor:string;store_credit_minor:string;payment_method:string;checkout_request_hash:string|null;checkout_token_hash:string|null}>(
        "SELECT order_number,status,payment_status,shipping_minor::text,discount_minor::text,delivery_estimate,total_minor::text,subtotal_minor::text,store_credit_minor::text,payment_method,checkout_request_hash,checkout_token_hash FROM orders WHERE idempotency_key=$1",
        [input.idempotencyKey],
      );
      if (prior.rowCount) {
        await client.query("ROLLBACK");
        if (prior.rows[0]!.checkout_request_hash && prior.rows[0]!.checkout_request_hash !== requestFingerprint) {
          return reply.code(409).send({ error:"IDEMPOTENCY_KEY_REUSED", message:"This checkout key has already been used for different order details. Refresh checkout and try again." });
        }
        const existing = prior.rows[0]!;
        return reply.code(200).send({
          order:{orderNumber:existing.order_number,status:existing.status,paymentStatus:existing.payment_status,totalMinor:existing.total_minor,subtotalMinor:existing.subtotal_minor,shippingMinor:existing.shipping_minor,discountMinor:existing.discount_minor,deliveryEstimate:existing.delivery_estimate,storeCreditMinor:existing.store_credit_minor,paymentMethod:existing.payment_method,currency:"PKR"},
          reused:true,
          previewClaimAccepted: Boolean(previewClaim && existing.checkout_token_hash === hash(previewClaim)),
          message:"This checkout request was already recorded. Use the original order confirmation.",
        });
      }

      if (input.useStoreCredit && !creditEnabled) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ message: "Simulated store credit is disabled." });
      }
      const ids = input.items.map((item) => item.variantId);
      const variants = await client.query<{
        id:string; product_id:string; sku:string; colour:string; size:string; stock_on_hand:number;
        reserved_quantity:number; category:string; price_minor:string; cost_minor:string|null; currency:string; product_name:string; product_active:boolean; variant_active:boolean;
      }>(
        `SELECT v.id,v.product_id,v.sku,v.colour,v.size,v.stock_on_hand,v.reserved_quantity,
                COALESCE(v.price_minor,p.price_minor)::text AS price_minor,v.cost_minor,p.currency,p.category,p.name AS product_name,p.is_active AS product_active,
                v.is_active AS variant_active
           FROM product_variants v JOIN catalog_products p ON p.id=v.product_id
          WHERE v.id=ANY($1::uuid[]) ORDER BY v.id FOR UPDATE OF v`,
        [ids],
      );
      if (variants.rowCount !== input.items.length) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ error:"PRODUCT_UNAVAILABLE", message:"One or more selected options are no longer available. Refresh the catalogue and try again." });
      }
      const byId = new Map(variants.rows.map((row) => [row.id,row]));
      let subtotal = 0;
      for (const item of input.items) {
        const variant = byId.get(item.variantId);
        if (!variant || !variant.product_active || !variant.variant_active || variant.currency !== "PKR") {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error:"PRODUCT_UNAVAILABLE", message:"One or more selected products are not available for sale." });
        }
        if (variant.stock_on_hand - variant.reserved_quantity < item.quantity) {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error:"INSUFFICIENT_STOCK", message:variant.product_name+" ("+variant.colour+", "+variant.size+") does not have enough stock." });
        }
        const line = Number(variant.price_minor) * item.quantity;
        if (!Number.isSafeInteger(line) || line < 0 || subtotal + line > 2_000_000_000) {
          await client.query("ROLLBACK");
          return reply.code(400).send({ error:"INVALID_ORDER_VALUE" });
        }
        subtotal += line;
      }

      const number = orderNumber(preview);
      await client.query("SELECT set_config('wa.stock_reason',$1,true)",["Checkout · "+number]);
      if (input.expectedSubtotalMinor !== undefined && input.expectedSubtotalMinor !== subtotal) {
        await client.query("ROLLBACK");
        return reply.code(409).send({error:"PRICE_CHANGED",message:"A price has changed. Review the updated bag before placing your order."});
      }
      const lines=input.items.map(item=>{
        const v=byId.get(item.variantId)!;
        return {id:v.id,category:v.category,product_id:v.product_id,value:Number(v.price_minor)*item.quantity};
      });
      const quote=preview?await calculateQuote(client,input.region,input.discountCode||"",lines,true,customerId):
        {shipping:0,discount:0,eta:"",allocations:new Map<string,number>()};
      if ((!preview&&input.discountCode)||quote.shipping!==(input.expectedShippingMinor??0)||quote.discount!==(input.expectedDiscountMinor??0)){
        await client.query("ROLLBACK");
        return reply.code(409).send({error:"QUOTE_CHANGED",message:"Review the updated delivery charge and discount before placing the order.",quote:{shipping:quote.shipping,discount:quote.discount,eta:quote.eta}});
      }
      const merchandise=subtotal-quote.discount;
      let credit = 0;
      if (input.useStoreCredit && customerId) {
        const available = await lockWallet(client, customerId);
        credit = Number(available < BigInt(merchandise) ? available : BigInt(merchandise));
        if (!credit || input.expectedStoreCreditMinor !== credit) {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error: "STORE_CREDIT_CHANGED", message: "The available credit or order total changed. Review the updated total before trying again." });
        }
      }
      const due = merchandise + quote.shipping - credit;
      const method = preview && due === 0 ? "cod" : input.paymentMethod;
      const status = method === "cod" ? "confirmed" : "pending_payment";
      const address = preview ? {
        recipientName: "Preview Test Customer", phone: "03000000000",
        addressLine1: "123 Example Test Street", addressLine2: "",
        city: "Test City", region: "Test Region", postalCode: "", countryCode: "PK",
      } : {
        recipientName:input.fullName, phone:input.phone, addressLine1:input.addressLine1,
        addressLine2:input.addressLine2, city:input.city, region:input.region,
        postalCode:input.postalCode, countryCode:"PK",
      };
      const inserted = await client.query(
        `INSERT INTO orders
          (order_number,customer_id,guest_email,currency,subtotal_minor,discount_minor,shipping_minor,tax_minor,total_minor,
           status,payment_status,shipping_address_snapshot,payment_method,shipping_quote_required,checkout_token_hash,idempotency_key,checkout_request_hash,store_credit_minor,discount_code,delivery_estimate)
         VALUES ($1,$2,$3,'PKR',$4,$13,$14,0,$11,$5,'pending',$6::jsonb,$7,false,$8,$9,$10,$12,$15,$16)
         RETURNING id,order_number,status,payment_status,total_minor::text`,
        [number,customerId,input.email.toLowerCase(),subtotal,status,JSON.stringify(address),method,hash(accessToken),input.idempotencyKey,requestFingerprint,due,credit,quote.discount,quote.shipping,input.discountCode??null,quote.eta],
      );
      const order = inserted.rows[0]!;
      if(preview&&customerId)await client.query("DELETE FROM preview_checkout_interest WHERE customer_id=$1",[customerId]);
      if(input.discountCode){
        await client.query("UPDATE preview_discounts SET uses=uses+1 WHERE code=$1",[input.discountCode]);
        await client.query(`UPDATE orders SET campaign_id=a.id FROM preview_campaigns a WHERE orders.id=$1 AND a.code=$2
          AND a.enabled AND (now() AT TIME ZONE 'Asia/Karachi')::date BETWEEN a.starts AND a.ends`,[order.id,input.discountCode]);
      }
      for (const item of input.items) {
        const variant = byId.get(item.variantId)!;
        const unit = Number(variant.price_minor);
        await client.query(
          `INSERT INTO order_items (order_id,product_id,variant_id,product_name_snapshot,sku_snapshot,size_snapshot,color_snapshot,quantity,unit_price_minor,line_total_minor,unit_cost_minor,promotion_minor,category_snapshot)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [order.id,variant.product_id,variant.id,variant.product_name,variant.sku,variant.size,variant.colour,item.quantity,unit,unit*item.quantity,variant.cost_minor,quote.allocations.get(variant.id)??0,variant.category],
        );
        await client.query("UPDATE product_variants SET reserved_quantity=reserved_quantity+$1,updated_at=now() WHERE id=$2",[item.quantity,variant.id]);
      }
      if (credit && customerId) {
        await recordCredit(client, {
          customerId, delta: -BigInt(credit), kind: "redeemed", source: "checkout",
          reason: "Applied at checkout", orderId: order.id,
        });
      }
      const provider = method;
      await client.query(
        "INSERT INTO payments (order_id,provider,amount_minor,currency,status,idempotency_key) VALUES ($1,$2,$3,'PKR','pending',$4)",
        [order.id,provider,due,input.idempotencyKey],
      );
      await client.query("COMMIT");
      return reply.code(201).send({
        testOnly: preview,
        order:{orderNumber:order.order_number,status:order.status,paymentStatus:order.payment_status,totalMinor:order.total_minor,subtotalMinor:String(subtotal),shippingMinor:String(quote.shipping),discountMinor:String(quote.discount),deliveryEstimate:quote.eta,storeCreditMinor:String(credit),currency:"PKR",paymentMethod:method},
        ...(previewClaim ? { previewClaimAccepted: true } : { accessToken }),
        shipping:{quoteRequired:false,chargeMinor:quote.shipping,message:preview ? "Test order only. No delivery or payment will occur." : "Free shipping within Pakistan. No delivery fee will be added to this order."},
        payment:{
          status:"pending",
          bankInstructionsAvailable:!preview&&method==="bank_transfer",
          bankTransfer:!preview&&method==="bank_transfer"?{
            accountTitle:env.BANK_TRANSFER_ACCOUNT_TITLE,
            bankName:env.BANK_TRANSFER_BANK_NAME,
            iban:env.BANK_TRANSFER_IBAN,
            accountNumber:env.BANK_TRANSFER_ACCOUNT_NUMBER,
            branch:env.BANK_TRANSFER_BRANCH,
            city:env.BANK_TRANSFER_CITY,
            instructions:"Transfer the order total shown at checkout. Shipping within Pakistan is free. Upload your transfer receipt against this order. Orders remain pending until the payment is verified by WA."
          }:undefined,
          cardGateway:"awaiting_merchant_credentials"
        },
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>undefined);
      if (error instanceof QuoteConflict)return reply.code(409).send({error:"CODE_UNAVAILABLE",message:error.message});
      if (typeof error==="object" && error!==null && "code" in error && error.code==="23505") {
        const existing = await db.query<{order_number:string;status:string;payment_status:string;total_minor:string;shipping_minor:string;discount_minor:string;delivery_estimate:string;subtotal_minor:string;store_credit_minor:string;payment_method:string;checkout_request_hash:string|null;checkout_token_hash:string|null}>(
          "SELECT order_number,status,payment_status,shipping_minor::text,discount_minor::text,delivery_estimate,total_minor::text,subtotal_minor::text,store_credit_minor::text,payment_method,checkout_request_hash,checkout_token_hash FROM orders WHERE idempotency_key=$1",
          [input.idempotencyKey],
        ).catch(() => ({ rows: [], rowCount: 0 } as any));
        if (existing.rowCount) {
          const prior = existing.rows[0]!;
          if (prior.checkout_request_hash && prior.checkout_request_hash !== requestFingerprint) {
            return reply.code(409).send({error:"IDEMPOTENCY_KEY_REUSED",message:"This checkout key has already been used for different order details."});
          }
          return reply.code(200).send({
            order:{orderNumber:prior.order_number,status:prior.status,paymentStatus:prior.payment_status,totalMinor:prior.total_minor,subtotalMinor:prior.subtotal_minor,shippingMinor:prior.shipping_minor,discountMinor:prior.discount_minor,deliveryEstimate:prior.delivery_estimate,storeCreditMinor:prior.store_credit_minor,paymentMethod:prior.payment_method,currency:"PKR"},
            reused:true,
            previewClaimAccepted: Boolean(previewClaim && prior.checkout_token_hash === hash(previewClaim)),
            message:"This checkout request was already recorded. Use the original order confirmation.",
          });
        }
        return reply.code(409).send({error:"CHECKOUT_ALREADY_SUBMITTED",message:"This checkout has already been submitted. Refresh your orders before trying again."});
      }
      request.log.error({err:error},"Checkout order creation failed");
      return reply.code(500).send({error:"CHECKOUT_FAILED",message:"We could not place this order. Please try again."});
    } finally { client.release(); }
  });

  app.post<{Params:{orderNumber:string}}>("/checkout/orders/:orderNumber/bank-transfer-proof", {config:{rateLimit:{max:5,timeWindow:"1 hour"}}}, async (request,reply) => {
    const parsed=proofSchema.safeParse(request.body);
    if(!parsed.success) return reply.code(400).send({error:"INVALID_PROOF",message:"Upload a JPG, PNG, WebP or PDF payment receipt under 5 MB."});
    const orderNo=request.params.orderNumber.trim().toUpperCase();
    if (env.PREVIEW_CHECKOUT_ENABLED && !orderNo.startsWith("WAT-")) {
      return reply.code(404).send({error:"ORDER_NOT_FOUND"});
    }
    const buffer=Buffer.from(parsed.data.dataBase64.replace(/^data:[^,]+,/,""),"base64");
    if(buffer.length<1||buffer.length>5*1024*1024) return reply.code(413).send({error:"PROOF_TOO_LARGE",message:"The receipt must be smaller than 5 MB."});
    const signatureOk =
      (parsed.data.mimeType==="image/jpeg" && buffer.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff]))) ||
      (parsed.data.mimeType==="image/png" && buffer.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) ||
      (parsed.data.mimeType==="image/webp" && buffer.toString("ascii",8,12)==="WEBP") ||
      (parsed.data.mimeType==="application/pdf" && buffer.toString("ascii",0,5)==="%PDF-");
    if(!signatureOk) return reply.code(400).send({error:"INVALID_FILE_CONTENT",message:"The uploaded file does not match its declared file type."});
    const client=await db.connect();
    try {
      await client.query("BEGIN");
      const order=await client.query<{id:string;payment_method:string;status:string;payment_status:string;checkout_token_hash:string|null;customer_id:string|null}>(
        "SELECT id,payment_method,status,payment_status,checkout_token_hash,customer_id FROM orders WHERE order_number=$1 FOR UPDATE",[orderNo],
      );
      const record=order.rows[0];
      const accessToken = parsed.data.accessToken;
      const session = request.cookies.wa_customer_session;
      const authorizedToken = accessToken && record?.checkout_token_hash === hash(accessToken);
      const ownedOrder = !authorizedToken && record?.customer_id && session && (await client.query(
        `SELECT 1 FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
          WHERE s.customer_id=$1 AND s.token_hash=$2 AND s.revoked_at IS NULL
            AND s.expires_at>now() AND c.status='active' LIMIT 1`,
        [record.customer_id,hash(session)],
      )).rowCount === 1;
      if(!record||record.payment_method!=="bank_transfer"||record.status!=="pending_payment"||record.payment_status!=="pending"||(!authorizedToken&&!ownedOrder)) {
        await client.query("ROLLBACK");
        return reply.code(404).send({error:"ORDER_NOT_FOUND",message:"The order or secure upload link could not be verified."});
      }
      const pending=await client.query("SELECT id FROM bank_transfer_proofs WHERE order_id=$1 AND review_status='pending' LIMIT 1",[record.id]);
      if(pending.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(409).send({error:"PROOF_ALREADY_RECEIVED",message:"A receipt is already awaiting review for this order. Please wait for WA to review it."});
      }
      await client.query(
        `INSERT INTO bank_transfer_proofs(order_id,file_name,mime_type,file_bytes)
         VALUES($1,$2,$3,$4)`,
        [record.id,safeFileName(parsed.data.fileName),parsed.data.mimeType,buffer],
      );
      await client.query("COMMIT");
      return reply.code(201).send({status:"received",message:"Your transfer receipt has been securely received and is awaiting verification."});
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>undefined);
      request.log.error({err:error},"Bank transfer proof upload failed");
      return reply.code(500).send({error:"PROOF_UPLOAD_FAILED",message:"We could not securely save this receipt. Please try again."});
    } finally { client.release(); }
  });


}

export async function orderAdminRoutes(app: FastifyInstance): Promise<void> {
  app.get<{Params:{orderNumber:string}}>("/:orderNumber/bank-transfer-proof",async(request,reply)=>{
    const admin=await requireAdmin(request,reply); if(!admin)return;
    if(admin.role!=="owner"&&admin.role!=="manager"&&admin.role!=="support") return reply.code(403).send({error:"INSUFFICIENT_PERMISSIONS"});
    const proof=await db.query<{id:string;order_id:string;file_name:string;mime_type:string;file_bytes:Buffer}>(
      `SELECT p.id,p.order_id,p.file_name,p.mime_type,p.file_bytes FROM bank_transfer_proofs p
        JOIN orders o ON o.id=p.order_id WHERE o.order_number=$1 ORDER BY p.uploaded_at DESC LIMIT 1`,
      [request.params.orderNumber.toUpperCase()],
    );
    if(!proof.rowCount)return reply.code(404).send({error:"PROOF_NOT_FOUND"});
    await db.query(
      "INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata) VALUES($1,'order.bank_transfer_proof_downloaded','order',$2,$3,$4::jsonb)",
      [admin.id,proof.rows[0]!.order_id,"Payment receipt downloaded for review.",JSON.stringify({orderNumber:request.params.orderNumber.toUpperCase(),proofId:proof.rows[0]!.id,mimeType:proof.rows[0]!.mime_type})],
    );
    return reply.type(proof.rows[0]!.mime_type)
      .header("Content-Disposition",'attachment; filename="'+proof.rows[0]!.file_name+'"')
      .header("X-Content-Type-Options","nosniff")
      .header("Content-Security-Policy","sandbox")
      .header("Cache-Control","private, no-store, max-age=0")
      .send(proof.rows[0]!.file_bytes);
  });

  app.patch<{Params:{orderNumber:string}}>("/:orderNumber/bank-transfer-review",async(request,reply)=>{
    const admin=await requireAdmin(request,reply); if(!admin)return;
    if(admin.role!=="owner"&&admin.role!=="manager")return reply.code(403).send({error:"INSUFFICIENT_PERMISSIONS"});
    const parsed=reviewSchema.safeParse(request.body); if(!parsed.success)return reply.code(400).send({error:"INVALID_REVIEW"});
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const order=await client.query<{id:string;status:string;payment_status:string;payment_method:string}>(
        "SELECT id,status,payment_status,payment_method FROM orders WHERE order_number=$1 FOR UPDATE",[request.params.orderNumber.toUpperCase()],
      );
      const row=order.rows[0]; if(!row){await client.query("ROLLBACK");return reply.code(404).send({error:"ORDER_NOT_FOUND"});}
      if(row.payment_method!=="bank_transfer"||row.status!=="pending_payment"||row.payment_status!=="pending"){await client.query("ROLLBACK");return reply.code(409).send({error:"ORDER_NOT_REVIEWABLE"});}
      const proof=await client.query<{id:string}>("SELECT id FROM bank_transfer_proofs WHERE order_id=$1 AND review_status='pending' ORDER BY uploaded_at DESC LIMIT 1 FOR UPDATE",[row.id]);
      if(!proof.rowCount){await client.query("ROLLBACK");return reply.code(409).send({error:"PENDING_PROOF_NOT_FOUND"});}
      if(parsed.data.decision==="approve"){
        await client.query("UPDATE bank_transfer_proofs SET review_status='approved',review_reason=$1,reviewed_by_admin_id=$2,reviewed_at=now() WHERE id=$3",[parsed.data.reason,admin.id,proof.rows[0]!.id]);
        await client.query("SELECT set_config('wa.stock_reason',$1,true)",["Payment approved · "+request.params.orderNumber]);
        const payment=await client.query(
          "UPDATE payments SET status='paid',paid_at=now() WHERE order_id=$1 AND provider='bank_transfer' AND status='pending' RETURNING id",
          [row.id],
        );
        if(payment.rowCount!==1) {
          await client.query("ROLLBACK");
          return reply.code(409).send({error:"PENDING_PAYMENT_NOT_FOUND",message:"The pending bank-transfer payment record could not be verified. No inventory was changed."});
        }
        const committed=await client.query(
          `UPDATE product_variants v
              SET stock_on_hand=v.stock_on_hand-i.quantity,
                  reserved_quantity=v.reserved_quantity-i.quantity,
                  updated_at=now()
             FROM order_items i
            WHERE i.order_id=$1 AND i.variant_id=v.id
              AND v.stock_on_hand>=i.quantity AND v.reserved_quantity>=i.quantity`,
          [row.id],
        );
        const expected=await client.query<{total:number;linked:number}>(
          "SELECT count(*)::int AS total,count(variant_id)::int AS linked FROM order_items WHERE order_id=$1",[row.id],
        );
        const expectedCount=Number(expected.rows[0]?.total??0);
        if(Number(expected.rows[0]?.linked??0)!==expectedCount || committed.rowCount!==expectedCount){
          await client.query("ROLLBACK");return reply.code(409).send({error:"INVENTORY_COMMIT_FAILED",message:"Reserved stock could not be safely committed. Review inventory before approving this payment."});
        }
        await client.query("UPDATE orders SET payment_status='paid',status='confirmed',updated_at=now() WHERE id=$1",[row.id]);
      }else{
        await client.query("UPDATE bank_transfer_proofs SET review_status='rejected',review_reason=$1,reviewed_by_admin_id=$2,reviewed_at=now() WHERE id=$3",[parsed.data.reason,admin.id,proof.rows[0]!.id]);
      }
      await client.query(
        "INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata) VALUES($1,$2,'order',$3,$4,$5::jsonb)",
        [admin.id,"order.bank_transfer_"+parsed.data.decision,row.id,parsed.data.reason,JSON.stringify({orderNumber:request.params.orderNumber})],
      );
      await client.query("COMMIT");
      return {status:parsed.data.decision==="approve"?"approved":"rejected"};
    }catch(error){await client.query("ROLLBACK").catch(()=>undefined);request.log.error({err:error},"Bank transfer review failed");return reply.code(500).send({error:"PAYMENT_REVIEW_FAILED"});}
    finally{client.release();}
  });
  app.patch<{Params:{orderNumber:string}}>("/:orderNumber/status",async(request,reply)=>{
    const admin=await requireAdmin(request,reply); if(!admin)return;
    if(!["owner","manager","fulfilment"].includes(admin.role)) return reply.code(403).send({error:"INSUFFICIENT_PERMISSIONS"});
    const parsed=z.object({
      status:z.enum(["processing","shipped","delivered","cancelled"]),
      reason:z.string().trim().min(5).max(500),
      tracking:z.object({
        courier:z.string().trim().min(2).max(80),
        number:z.string().trim().min(2).max(100),
      }).optional(),
    }).refine(({status,tracking})=>!tracking||status==="shipped").safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:"INVALID_ORDER_UPDATE",message:"Choose a valid next status and provide an operational note."});
    const number=request.params.orderNumber.trim().toUpperCase();
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const exchange = env.PREVIEW_CHECKOUT_ENABLED
        ? (await client.query<{ id: string; status: string; inspection_passed: boolean | null }>(
          `SELECT r.id,r.status,r.inspection_passed FROM order_return_requests r
           JOIN orders o ON o.id=r.replacement_order_id WHERE o.order_number=$1 FOR UPDATE OF r`, [number],
        )).rows[0] : undefined;
      const result=await client.query<{id:string;status:string;payment_status:string;payment_method:string;customer_id:string|null;total_minor:string;warehouse_stage:string|null}>(
        "SELECT id,status,payment_status,payment_method,customer_id,warehouse_stage,total_minor::text FROM orders WHERE order_number=$1 FOR UPDATE",[number]);
      const order=result.rows[0];
      if(!order){await client.query("ROLLBACK");return reply.code(404).send({error:"ORDER_NOT_FOUND"});}
      const next=parsed.data.status;
      if((next==="shipped"&&env.PREVIEW_CHECKOUT_ENABLED&&order.warehouse_stage!=="packed")||
          (next==="delivered"&&order.warehouse_stage!==null)){
        await client.query("ROLLBACK");
        return reply.code(409).send({message:next==="shipped"?"Finish picking and packing before dispatch.":"Resolve the delivery exception first."});
      }
      await client.query("SELECT set_config('wa.stock_reason',$1,true)",[next+" · "+number]);
      const allowed =
        (order.status==="pending_payment" && next==="cancelled") ||
        (order.status==="confirmed" && (next==="processing" || next==="cancelled")) ||
        (order.status==="processing" && (next==="shipped" || next==="cancelled")) ||
        (order.status==="shipped" && next==="delivered");
      if(!allowed){await client.query("ROLLBACK");return reply.code(409).send({error:"INVALID_STATUS_TRANSITION",message:"This order cannot move from "+order.status+" to "+next+"."});}
      if(next==="cancelled" && order.payment_status!=="pending"){
        await client.query("ROLLBACK");return reply.code(409).send({error:"REFUND_REQUIRED",message:"This order has a recorded payment. Use the refund process before cancelling it."});
      }
      if (exchange && (next === "processing" || next === "shipped") && exchange.inspection_passed !== true) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ error: "EXCHANGE_INSPECTION_REQUIRED", message: "Pass the original item's physical inspection before preparing or dispatching the replacement." });
      }
      if (exchange && next === "cancelled") {
        if (exchange.status !== "approved") {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error: "EXCHANGE_ALREADY_RECEIVED", message: "Review the linked exchange before cancelling the replacement." });
        }
        await client.query(
          "UPDATE order_return_requests SET status='declined', refund_minor=NULL, admin_note=$2, updated_at=now() WHERE id=$1",
          [exchange.id, parsed.data.reason],
        );
      }
      if(next==="cancelled"){
        await client.query(
          "UPDATE bank_transfer_proofs SET review_status='rejected',review_reason='Order cancelled before payment review.',reviewed_by_admin_id=$2,reviewed_at=now() WHERE order_id=$1 AND review_status='pending'",
          [order.id,admin.id],
        );
        const released=await client.query(
          `UPDATE product_variants v
              SET reserved_quantity=v.reserved_quantity-i.quantity,updated_at=now()
             FROM order_items i
            WHERE i.order_id=$1 AND i.variant_id=v.id AND v.reserved_quantity>=i.quantity`,[order.id]);
        const expected=await client.query<{total:number;linked:number}>(
          "SELECT count(*)::int AS total,count(variant_id)::int AS linked FROM order_items WHERE order_id=$1",[order.id],
        );
        const expectedCount=Number(expected.rows[0]?.total??0);
        if(Number(expected.rows[0]?.linked??0)!==expectedCount || released.rowCount!==expectedCount){
          await client.query("ROLLBACK");return reply.code(409).send({error:"INVENTORY_RESERVATION_MISMATCH",message:"Stock reservation could not be safely released. Please contact technical support."});
        }
      }
      if (next === "cancelled" && env.PREVIEW_CHECKOUT_ENABLED) {
        const restored = await reverseOrderCredit(client, order.id, admin.id);
        if (restored) {
          await client.query("UPDATE payments SET status='failed' WHERE order_id=$1 AND status='pending'", [order.id]);
          await client.query("UPDATE orders SET payment_status='failed' WHERE id=$1", [order.id]);
        }
      }
      if(next==="shipped" && order.payment_method==="cod"){
        const consumed=await client.query(
          `UPDATE product_variants v
              SET stock_on_hand=v.stock_on_hand-i.quantity,
                  reserved_quantity=v.reserved_quantity-i.quantity,updated_at=now()
             FROM order_items i
            WHERE i.order_id=$1 AND i.variant_id=v.id
              AND v.stock_on_hand>=i.quantity AND v.reserved_quantity>=i.quantity`,[order.id]);
        const expected=await client.query<{total:number;linked:number}>(
          "SELECT count(*)::int AS total,count(variant_id)::int AS linked FROM order_items WHERE order_id=$1",[order.id],
        );
        const expectedCount=Number(expected.rows[0]?.total??0);
        if(Number(expected.rows[0]?.linked??0)!==expectedCount || consumed.rowCount!==expectedCount){
          await client.query("ROLLBACK");return reply.code(409).send({error:"INVENTORY_COMMIT_FAILED",message:"Stock could not be safely committed for shipment. Review inventory before retrying."});
        }
      }
      const previewDelivery = env.PREVIEW_CHECKOUT_ENABLED && number.startsWith("WAT-") && next === "delivered";
      if (previewDelivery && order.payment_method === "cod") {
        const payment = await client.query(
          "UPDATE payments SET status='paid', paid_at=now() WHERE order_id=$1 AND provider='cod' AND status='pending'",
          [order.id],
        );
        if (payment.rowCount !== 1) {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error: "PENDING_PAYMENT_NOT_FOUND", message: "No pending simulated cash payment was found." });
        }
        await client.query("UPDATE orders SET payment_status='paid' WHERE id=$1", [order.id]);
      }

      const earning = previewDelivery && order.customer_id
        ? (await client.query<{ earn_spend_minor: number }>(
          "SELECT earn_spend_minor FROM circle_membership_settings WHERE id AND earning_enabled FOR SHARE",
        )).rows[0] : undefined;
      const points = earning ? BigInt(order.total_minor) / BigInt(earning.earn_spend_minor) : 0n;
      if (points > 0n && order.customer_id) {
        const account = await client.query<{ id: string }>(
          `INSERT INTO loyalty_accounts (customer_id, points_balance, lifetime_earned)
           VALUES ($1, $2, $2)
           ON CONFLICT (customer_id) DO UPDATE
             SET points_balance=loyalty_accounts.points_balance + $2,
                 lifetime_earned=loyalty_accounts.lifetime_earned + $2, updated_at=now()
           RETURNING id`,
          [order.customer_id, points.toString()],
        );
        await client.query(
          `INSERT INTO loyalty_transactions (loyalty_account_id, order_id, type, status, points, reason, created_by_admin_id)
           VALUES ($1, $2, 'earn', 'available', $3, 'Preview order delivery', $4)`,
          [account.rows[0]!.id, order.id, points.toString(), admin.id],
        );
      }
      await client.query(
        `UPDATE orders SET status=$1::order_status,warehouse_stage=NULL,
          delivered_at=CASE WHEN $1::order_status='delivered' THEN now() ELSE delivered_at END,
          shipped_at=CASE WHEN $1::order_status='shipped' THEN now() ELSE shipped_at END,
          courier_name=COALESCE($3,courier_name), tracking_number=COALESCE($4,tracking_number),
          updated_at=now() WHERE id=$2`,
        [next,order.id,parsed.data.tracking?.courier??null,parsed.data.tracking?.number??null],
      );
      await client.query(
        "INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata) VALUES($1,$2,'order',$3,$4,$5::jsonb)",
        [admin.id,"order.status_"+next,order.id,parsed.data.reason,JSON.stringify({orderNumber:number,previousStatus:order.status,newStatus:next,paymentMethod:order.payment_method})]);
      await client.query("COMMIT");
      return {status:"updated",orderNumber:number,previousStatus:order.status,newStatus:next};
    }catch(error){await client.query("ROLLBACK").catch(()=>undefined);request.log.error({err:error},"Order status update failed");return reply.code(500).send({error:"ORDER_STATUS_UPDATE_FAILED"});}
    finally{client.release();}
  });
}
