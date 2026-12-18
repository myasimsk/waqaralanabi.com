import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";
import { creditEnabled, lockWallet, recordCredit } from "./store-credit.js";
import { expireLockedReplacement } from "./replacement-expiry.js";
import { requireAdmin } from "./admin.js";

import { manualBankCondition, registerBankRoutes } from "./refund-bank.js";

const selection = z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(10) });
const photoSchema = z.object({
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  data: z.base64().min(4).max(2_800_000),
});
const photoPair = z.object({ front: photoSchema, back: photoSchema });
const returnLine = selection.extend({ photos: z.array(photoPair).min(1).max(10) })
  .refine(({quantity, photos}) => photos.length === quantity);
const requestSchema = z.object({
  requestId: z.string().uuid(),
  orderId: z.string().uuid(),
  kind: z.enum(["refund", "exchange"]),
  refundMethod: z.enum(["money", "circle_credit"]).optional(),
  reason: z.string().trim().min(3).max(500),
  eligibleCondition: z.literal(true),
  items: z.array(returnLine).min(1).max(20),
  replacement: z.array(selection).max(20).default([]),
}).refine(({ kind, items, replacement, refundMethod }) =>
  (kind === "refund" || refundMethod === undefined) &&
  new Set(items.map((item) => item.id)).size === items.length &&
  new Set(replacement.map((item) => item.id)).size === replacement.length &&
  (kind === "exchange" ? replacement.length > 0 : replacement.length === 0),
);
const reviewSchema = z.object({
  action: z.enum(["approve", "decline", "receive", "inspect_pass", "inspect_fail", "authorize_refund", "complete"]),
  note: z.string().trim().min(5).max(500),
  shippingMinor: z.number().int().min(0).max(1_000_000).optional(),
  restock: z.boolean().default(false),
  damage:z.array(z.object({line:z.uuid(),units:z.number().int().nonnegative()})).max(100).default([]),
  bankRevision: z.uuid().optional(),
  settleAsCredit: z.boolean().default(false),
});

type ReturnableItem = {
  id: string;
  name: string;
  colour: string | null;
  size: string | null;
  quantity: number;
  lineMinor: string;
  remainingQuantity: number;
  remainingMinor: string;
  remainingWalletMinor: string;
};

type Replacement = {
  id: string;
  product_id: string;
  name: string;
  sku: string;
  colour: string;
  size: string;
  price_minor: string;
  available: number;
  quantity: number;
};

type ReturnRequest = {
  id: string;
  customer_id: string;
  order_id: string;
  kind: "exchange" | "refund";
  status: "requested" | "approved" | "declined" | "received" | "completed";
  credit_minor: string;
  replacement_items: Replacement[];
  replacement_order_id: string | null;
  refund_minor: string | null;
  refund_method: "money" | "circle_credit" | null;
  refund_reward_basis_points: number;
  inspection_passed: boolean | null;
  refund_authorized_at: string | null;
  guest_email: string | null;
  shipping_address_snapshot: unknown;
};

const returnableItems = `
  WITH priced AS (
    SELECT i.*, i.line_total_minor-COALESCE(i.promotion_minor,0) AS net_line, SUM(i.line_total_minor-COALESCE(i.promotion_minor,0)) OVER (PARTITION BY i.order_id ORDER BY i.id) AS running,
           o.subtotal_minor-CASE WHEN o.discount_code IS NOT NULL THEN o.discount_minor ELSE 0 END AS subtotal_minor, LEAST(CASE WHEN o.discount_code IS NULL THEN o.discount_minor ELSE 0 END + o.store_credit_minor, o.subtotal_minor) AS discount, o.store_credit_minor
    FROM order_items i JOIN orders o ON o.id=i.order_id
    WHERE o.customer_id=$1 AND ($2::uuid IS NULL OR o.id=$2)
      AND o.status='delivered' AND o.payment_status='paid'
      AND o.delivered_at >= now() - interval '7 days'
  )
  SELECT i.order_id AS "orderId", i.id, i.product_name_snapshot AS name,
    i.color_snapshot AS colour, i.size_snapshot AS size, i.quantity,
    i.line_total_minor AS "lineMinor",
    (i.quantity-COALESCE(a.quantity,0))::int AS "remainingQuantity",
    (i.net_line
      - COALESCE(floor(i.running*i.discount/NULLIF(i.subtotal_minor,0)),0)
      + COALESCE(floor((i.running-i.net_line)*i.discount/NULLIF(i.subtotal_minor,0)),0)
      - COALESCE(a.credit,0))::bigint AS "remainingMinor",
    (COALESCE(floor(i.running*i.store_credit_minor/NULLIF(i.subtotal_minor,0)),0)
      - COALESCE(floor((i.running-i.net_line)*i.store_credit_minor/NULLIF(i.subtotal_minor,0)),0)
      - COALESCE(a.wallet,0))::bigint AS "remainingWalletMinor"
  FROM priced i
  LEFT JOIN LATERAL (
    SELECT SUM(l.quantity) AS quantity, SUM(l.credit_minor) AS credit, SUM(l.wallet_restore_minor) AS wallet
    FROM order_return_items l JOIN order_return_requests r ON r.id=l.request_id
    WHERE l.order_item_id=i.id AND r.status<>'declined'
  ) a ON true
  ORDER BY i.id
`;

function decodePhoto(photo: z.infer<typeof photoSchema>) {
  const bytes = Buffer.from(photo.data, "base64");
  const valid = photo.mime === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
    photo.mime === "image/jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) :
      bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return valid && bytes.length <= 2 * 1024 * 1024 ? bytes : null;
}

const requestsQuery = `
  SELECT (${manualBankCondition}) AS bank_required, r.refund_method,
    CASE WHEN $2::boolean THEN (SELECT suffix FROM refund_bank_details WHERE request_id=r.id AND expires_at>now()) END AS bank_suffix,
    r.id, r.kind, r.status, r.reason, r.credit_minor, r.shipping_minor, r.refund_minor, r.store_credit_issued_minor,
    r.created_at, r.updated_at, r.replacement_expires_at, r.replacement_expired_at, r.admin_note, r.received_at, r.inspected_at, r.inspection_passed,
    r.original_parcel_courier, r.original_parcel_tracking, r.original_parcel_dispatched_at,
    r.refund_authorized_at, r.completed_at, o.order_number, replacement.order_number AS replacement_order_number,
    replacement.total_minor AS replacement_total_minor, replacement.status AS replacement_status, r.replacement_items,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', i.product_name_snapshot, 'size', i.size_snapshot,
        'colour', i.color_snapshot, 'line',l.order_item_id, 'quantity', l.quantity, 'creditMinor', l.credit_minor::text))
      FROM order_return_items l JOIN order_items i ON i.id=l.order_item_id WHERE l.request_id=r.id
    ), '[]'::jsonb) AS items
  , CASE WHEN $1::uuid IS NULL THEN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', p.id, 'unit', p.unit, 'side', p.side, 'name', i.product_name_snapshot)
      ORDER BY p.order_item_id, p.unit, CASE p.side WHEN 'front' THEN 0 ELSE 1 END)
    FROM order_return_photos p JOIN order_items i ON i.id=p.order_item_id WHERE p.request_id=r.id
  ), '[]'::jsonb) ELSE '[]'::jsonb END AS photos
  FROM order_return_requests r JOIN orders o ON o.id=r.order_id
  LEFT JOIN orders replacement ON replacement.id=r.replacement_order_id
  WHERE ($1::uuid IS NULL OR r.customer_id=$1)
  ORDER BY r.created_at DESC LIMIT 100
`;

async function rollback(client: PoolClient) {
  await client.query("ROLLBACK").catch(() => undefined);
}

export async function customerReturnRoutes(app: FastifyInstance) {
  registerBankRoutes(app, false);
  app.get("/", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const [orders, items, requests] = await Promise.all([
      db.query(`SELECT id, order_number, delivered_at FROM orders
        WHERE customer_id=$1 AND status='delivered' AND payment_status='paid'
          AND delivered_at >= now() - interval '7 days'
        ORDER BY delivered_at DESC LIMIT 50`, [customer]),
      db.query<ReturnableItem & { orderId: string }>(returnableItems, [customer, null]),
      db.query(requestsQuery, [customer,true]),
    ]);
    const policy = creditEnabled ? (await db.query(
      "SELECT refund_to_credit,refund_reward_enabled,refund_reward_basis_points FROM circle_membership_settings WHERE id"
    )).rows[0] : null;
    return {
      orders: orders.rows.map((order) => ({ ...order, items: items.rows.filter((item) => item.orderId === order.id && item.remainingQuantity > 0) }))
        .filter((order) => order.items.length),
      requests: requests.rows,
      circleRefundAvailable: Boolean(policy?.refund_to_credit),
      refundRewardBasisPoints: policy?.refund_to_credit && policy.refund_reward_enabled ? policy.refund_reward_basis_points : 0,
    };
  });

  app.post("/", { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } }, async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Choose the items, attach front and back photos for each unit, and confirm the item condition." });
    const input = parsed.data;
    const photos = input.items.flatMap(line => line.photos.flatMap((pair, index) =>
      (["front", "back"] as const).map(side => ({
        item: line.id, unit: index + 1, side, mime: pair[side].mime, bytes: decodePhoto(pair[side]),
      })),
    ));
    if (photos.some(photo => !photo.bytes) || photos.reduce((sum, photo) => sum + (photo.bytes?.length ?? 0), 0) > 5 * 1024 * 1024) {
      return reply.code(400).send({ message: "Upload JPG, PNG or WebP photos up to 2 MB each and 5 MB total." });
    }
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      // Serialise claims against the same original order, including concurrent requests.
      await client.query("SELECT id FROM orders WHERE id=$1 AND customer_id=$2 FOR UPDATE", [input.orderId, customer]);
      const existing = await client.query<{ credit_minor: string }>("SELECT credit_minor FROM order_return_requests WHERE id=$1 AND customer_id=$2 AND order_id=$3", [input.requestId, customer, input.orderId]);
      if (existing.rows[0]) {
        await client.query("COMMIT");
        return { id: input.requestId, creditMinor: existing.rows[0].credit_minor };
      }

      const items = await client.query<ReturnableItem>(returnableItems, [customer, input.orderId]);
      const claims = input.items.flatMap((line) => {
        const item = items.rows.find((row) => row.id === line.id);
        if (!item || line.quantity > item.remainingQuantity) return [];
        const credit = BigInt(item.remainingMinor) * BigInt(line.quantity) / BigInt(item.remainingQuantity);
        const wallet = BigInt(item.remainingWalletMinor) * BigInt(line.quantity) / BigInt(item.remainingQuantity);
        return [{ ...line, credit, wallet }];
      });
      if (claims.length !== input.items.length) {
        await rollback(client);
        return reply.code(409).send({ message: "Some selected items are unavailable for return. Check the available quantities and the seven-day deadline." });
      }
      const creditMinor = claims.reduce((total, line) => total + line.credit, 0n);
      let rewardRate = 0;
      if (input.refundMethod === "circle_credit") {
        const { rows: [rules] } = await client.query(
          "SELECT refund_to_credit, refund_reward_enabled, refund_reward_basis_points FROM circle_membership_settings WHERE id FOR SHARE",
        );
        if (!creditEnabled || !rules?.refund_to_credit) {
          await rollback(client);
          return reply.code(409).send({ message: "WA Circle Credit is currently unavailable for refunds." });
        }
        if (rules.refund_reward_enabled) rewardRate = rules.refund_reward_basis_points;
      }
      let replacement: Replacement[] = [];
      if (input.kind === "exchange") {
        const catalogue = await client.query<Omit<Replacement, "quantity">>(
          `SELECT v.id, v.product_id, p.name, v.sku, v.colour, v.size, COALESCE(v.price_minor,p.price_minor) AS price_minor,
             v.stock_on_hand-v.reserved_quantity AS available
           FROM product_variants v JOIN catalog_products p ON p.id=v.product_id
           WHERE v.id=ANY($1::uuid[]) AND p.is_active AND v.is_active AND p.currency='PKR'`,
          [input.replacement.map((line) => line.id)],
        );
        replacement = input.replacement.flatMap((line) => {
          const variant = catalogue.rows.find((item) => item.id === line.id);
          return variant && variant.available >= line.quantity ? [{ ...variant, quantity: line.quantity }] : [];
        });
        if (replacement.length !== input.replacement.length) {
          await rollback(client);
          return reply.code(409).send({ message: "A replacement option is unavailable. Choose another size or colour." });
        }
      }

      await client.query(
        `INSERT INTO order_return_requests (id, customer_id, order_id, kind, reason, credit_minor, replacement_items, refund_method, refund_reward_basis_points)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)`,
        [input.requestId, customer, input.orderId, input.kind, input.reason, creditMinor.toString(), JSON.stringify(replacement), input.refundMethod ?? null, rewardRate],
      );
      for (const claim of claims) {
        await client.query("INSERT INTO order_return_items (request_id,order_item_id,quantity,credit_minor,wallet_restore_minor) VALUES ($1,$2,$3,$4,$5)",
          [input.requestId, claim.id, claim.quantity, claim.credit.toString(), claim.wallet.toString()]);
      }
      for (const photo of photos) {
        await client.query(
          "INSERT INTO order_return_photos (request_id,order_item_id,unit,side,mime_type,file_bytes) VALUES ($1,$2,$3,$4,$5,$6)",
          [input.requestId, photo.item, photo.unit, photo.side, photo.mime, photo.bytes],
        );
      }
      await client.query("COMMIT");
      return reply.code(201).send({ id: input.requestId, creditMinor: creditMinor.toString() });
    } catch (error) {
      await rollback(client);
      throw error;
    } finally {
      client.release();
    }
  });
}

async function createReplacementOrder(client: PoolClient, request: ReturnRequest, shipping: number) {
  const lines = request.replacement_items;
  const stock = await client.query<{ id: string; available: number; cost_minor: string | null }>(
    `SELECT v.id, v.cost_minor, v.stock_on_hand-v.reserved_quantity AS available
     FROM product_variants v JOIN catalog_products p ON p.id=v.product_id
     WHERE v.id=ANY($1::uuid[]) AND v.is_active AND p.is_active ORDER BY v.id FOR UPDATE OF v`,
    [lines.map((line) => line.id)],
  );
  if (lines.some((line) => (stock.rows.find((item) => item.id === line.id)?.available ?? 0) < line.quantity)) return null;
  const subtotal = lines.reduce((total, line) => total + BigInt(line.price_minor) * BigInt(line.quantity), 0n);
  const credit = BigInt(request.credit_minor);
  const discount = credit > subtotal ? subtotal : credit;
  const due = subtotal - discount + BigInt(shipping);
  const number = "WAT-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomBytes(5).toString("hex").toUpperCase();
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO orders (order_number,customer_id,guest_email,currency,subtotal_minor,discount_minor,
      shipping_minor,total_minor,status,payment_status,shipping_address_snapshot,payment_method)
     VALUES ($1,$2,$3,'PKR',$4,$5,$6,$7,'confirmed','pending',$8::jsonb,'cod') RETURNING id`,
    [number, request.customer_id, request.guest_email, subtotal.toString(), discount.toString(),
      shipping, due.toString(), JSON.stringify(request.shipping_address_snapshot)],
  );
  const orderId = inserted.rows[0]!.id;
  for (const line of lines) {
    await client.query(
      `INSERT INTO order_items (order_id,product_id,variant_id,product_name_snapshot,sku_snapshot,
        size_snapshot,color_snapshot,quantity,unit_price_minor,line_total_minor,unit_cost_minor)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [orderId, line.product_id, line.id, line.name, line.sku, line.size, line.colour, line.quantity, line.price_minor,
        (BigInt(line.price_minor)*BigInt(line.quantity)).toString(),stock.rows.find(item=>item.id===line.id)?.cost_minor ?? null],
    );
    await client.query("UPDATE product_variants SET reserved_quantity=reserved_quantity+$1, updated_at=now() WHERE id=$2", [line.quantity, line.id]);
  }
  await client.query("INSERT INTO payments (order_id,provider,amount_minor,currency,status) VALUES ($1,'cod',$2,'PKR','pending')", [orderId, due.toString()]);
  return { orderId, unusedCredit: credit - discount };
}

export async function adminReturnRoutes(app: FastifyInstance) {
  registerBankRoutes(app, true);
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager", "support"].includes(admin.role)) return reply.code(403).send({ message: "Returns access is restricted." });
    const rules = creditEnabled && admin.role === "owner"
      ? (await db.query("SELECT refund_to_credit,exchange_to_credit FROM circle_membership_settings WHERE id")).rows[0]
      : null;
    return { requests: (await db.query(requestsQuery, [null,admin.role==="owner"])).rows, creditSettlement: rules };
  });

  app.get<{ Params: { id: string; photoId: string } }>("/:id/photos/:photoId", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager", "support"].includes(admin.role)) return reply.code(403).send({ message: "Returns access is restricted." });
    const ids = z.object({id: z.string().uuid(), photoId: z.string().uuid()}).safeParse(request.params);
    if (!ids.success) return reply.code(404).send({ message: "Photo not found." });
    const { rows: [photo] } = await db.query<{mime_type: string; file_bytes: Buffer}>(
      "SELECT mime_type, file_bytes FROM order_return_photos WHERE request_id=$1 AND id=$2", [ids.data.id, ids.data.photoId],
    );
    if (!photo) return reply.code(404).send({ message: "Photo not found." });
    return reply.type(photo.mime_type).header("Cache-Control","private, no-store")
      .header("X-Content-Type-Options","nosniff").send(photo.file_bytes);
  });

  app.post<{ Params: { id: string } }>("/:id/original-parcel", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager"].includes(admin.role)) return reply.code(403).send({ message: "Only an owner or manager can record dispatch." });
    const id = z.uuid().safeParse(request.params.id);
    const parcel = z.object({
      courier: z.string().trim().min(2).max(80),
      tracking: z.string().trim().min(2).max(120),
    }).safeParse(request.body);
    if (!id.success || !parcel.success) return reply.code(400).send({ message: "Enter the courier name and tracking reference." });
    const { courier, tracking } = parcel.data;
    const result = await db.query(
      `WITH dispatched AS (
        UPDATE order_return_requests SET original_parcel_courier=$2, original_parcel_tracking=$3,
          original_parcel_dispatched_at=now(), updated_at=now()
        WHERE id=$1 AND status='received' AND inspection_passed IS FALSE AND original_parcel_dispatched_at IS NULL
        RETURNING id, order_id, customer_id
      ), notified AS (
        INSERT INTO customer_notifications (customer_id,category,summary)
        SELECT d.customer_id,'returns','Original parcel sent back · ' || o.order_number
        FROM dispatched d JOIN orders o ON o.id=d.order_id
      )
      INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_id,reason,metadata)
        SELECT $4,'return.original_dispatched','order_return_request',id,'Recorded original parcel dispatch',
          jsonb_build_object('courier',$2::text,'tracking',$3::text) FROM dispatched RETURNING entity_id`,
      [id.data, courier, tracking, admin.id],
    );
    if (!result.rowCount) return reply.code(409).send({ message: "Dispatch is available once after a failed inspection. Refresh the request." });
    return { dispatched: true };
  });

  app.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager"].includes(admin.role)) return reply.code(403).send({ message: "Only an owner or manager can review requests." });
    const id = z.string().uuid().safeParse(request.params.id);
    const parsed = reviewSchema.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ message: "Enter a valid review note and shipping amount." });
    const { action, note, shippingMinor, restock, settleAsCredit } = parsed.data;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { rows: [record] } = await client.query<ReturnRequest>(
        `SELECT r.*, o.guest_email, o.shipping_address_snapshot
         FROM order_return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=$1 FOR UPDATE OF r`, [id.data]);
      if (!record) {
        await rollback(client);
        return reply.code(404).send({ message: "Request not found." });
      }
      if (action === "receive" && await expireLockedReplacement(client,record.id)) {
        await client.query("COMMIT");
        return reply.code(409).send({ message: "The replacement reservation expired before the parcel was received." });
      }
      const hasRefund = BigInt(record.refund_minor ?? 0) > 0n;
      const next = record.status === "requested" ? { approve: "approved", decline: "declined" } :
        record.status === "approved" ? { receive: "received" } :
        record.status !== "received" ? {} :
        record.inspection_passed === null ? { inspect_pass: "received", inspect_fail: "received" } :
        !record.inspection_passed ? {} :
        hasRefund && !record.refund_authorized_at ? { authorize_refund: "received" } :
        { complete: "completed" };
      const status = (next as Partial<Record<typeof action, string>>)[action];
      await client.query("SELECT set_config('wa.stock_reason',$1,true)",["Return "+action+" · "+record.id]);
      if (!status || (restock && action !== "inspect_pass") || (parsed.data.damage.length&&!restock)) {
        await rollback(client);
        return reply.code(409).send({ message: "This action is unavailable at the current request stage." });
      }
      if ((action === "authorize_refund" || (action === "complete" && hasRefund)) && admin.role !== "owner") {
        await rollback(client);
        return reply.code(403).send({ message: "Only the owner can authorize or record refunds." });
      }
      if (settleAsCredit && record.kind === "refund" && record.refund_method !== "circle_credit") {
        await rollback(client);
        return reply.code(409).send({ message: "Customer consent is required for a WA Circle refund." });
      }
      if (action === "complete") {
        const manual = await client.query(`SELECT 1 FROM order_return_requests r JOIN orders o ON o.id=r.order_id
          WHERE r.id=$1 AND ${manualBankCondition}`, [record.id]);
        if (manual.rowCount) {
          const removed = await client.query("DELETE FROM refund_bank_details WHERE request_id=$1 AND revision=$2 AND expires_at>now() RETURNING request_id",
            [record.id,parsed.data.bankRevision ?? null]);
          if (!removed.rowCount || settleAsCredit) {
            await rollback(client);
            return reply.code(409).send({message:"Review the current bank details before recording the simulated monetary refund."});
          }
          await client.query("INSERT INTO refund_bank_events(request_id,actor_id,event) VALUES($1,$2,'settled')",[record.id,admin.id]);
        }
      }
      if (action === "complete" && record.kind === "exchange") {
        const { rows: [replacement] } = await client.query<{ status: string; payment_status: string }>(
          "SELECT status, payment_status FROM orders WHERE id=$1", [record.replacement_order_id],
        );
        if (replacement?.status !== "delivered" || replacement.payment_status !== "paid") {
          await rollback(client);
          return reply.code(409).send({ message: "Mark the replacement delivered and confirm its payment before completing this exchange." });
        }
      }
      if (action === "inspect_fail" && record.replacement_order_id) {
        const cancelled = await client.query(
          `UPDATE orders SET status='cancelled', payment_status='failed', updated_at=now()
           WHERE id=$1 AND status IN ('confirmed','processing') AND payment_status='pending'`,
          [record.replacement_order_id],
        );
        if (cancelled.rowCount !== 1) {
          await rollback(client);
          return reply.code(409).send({ message: "This replacement has already moved beyond reservation. Review the replacement order before failing inspection." });
        }
        const released = await client.query(
          `WITH quantities AS (
             SELECT variant_id, sum(quantity)::int AS quantity FROM order_items WHERE order_id=$1 GROUP BY variant_id
           ), updated AS (
             UPDATE product_variants v SET reserved_quantity=v.reserved_quantity-q.quantity, updated_at=now()
             FROM quantities q WHERE v.id=q.variant_id AND v.reserved_quantity>=q.quantity RETURNING v.id
           )
           SELECT (SELECT count(*) FROM updated)=(SELECT count(*) FROM quantities)
             AND EXISTS (SELECT 1 FROM quantities) AS complete`, [record.replacement_order_id],
        );
        const payment = await client.query(
          "UPDATE payments SET status='failed' WHERE order_id=$1 AND status='pending'", [record.replacement_order_id],
        );
        if (!released.rows[0]?.complete || payment.rowCount !== 1) {
          await rollback(client);
          return reply.code(409).send({ message: "The replacement reservation or simulated payment could not be closed safely. Review the order before retrying." });
        }
      }
      if (restock) {
        const inventory = await client.query<{ variant_id: string | null; quantity: number; line:string }>(
          `SELECT i.variant_id,l.quantity,l.order_item_id AS line
           FROM order_return_items l JOIN order_items i ON i.id=l.order_item_id
           WHERE l.request_id=$1 ORDER BY i.variant_id`, [record.id],
        );
        const damage=new Map(parsed.data.damage.map(row=>[row.line,row.units]));
        if(damage.size!==parsed.data.damage.length||parsed.data.damage.some(d=>!inventory.rows.some(r=>r.line===d.line&&d.units<=r.quantity))){
          await rollback(client);
          return reply.code(409).send({message:"Match damage counts to the inspected return lines."});
        }
        if (inventory.rows.some(({ variant_id }) => !variant_id)) {
          await rollback(client);
          return reply.code(409).send({ message: "A returned item is missing its inventory variant. Record inspection without restocking and review inventory separately." });
        }
        for (const { variant_id, quantity,line } of inventory.rows) {
          const damaged=damage.get(line)||0;
          await client.query("UPDATE order_return_items SET damaged_units=$3 WHERE request_id=$1 AND order_item_id=$2",[record.id,line,damaged]);
          await client.query("UPDATE product_variants SET stock_on_hand=stock_on_hand+$2, damaged_units=damaged_units+$3,updated_at=now() WHERE id=$1", [variant_id, quantity-damaged,damaged]);
        }
      }
      if (action === "approve") {
        const { rows: [evidence] } = await client.query<{ complete: boolean }>(
          "SELECT NOT EXISTS (SELECT 1 FROM order_return_items i WHERE i.request_id=$1 AND i.quantity*2 <> (SELECT count(*) FROM order_return_photos p WHERE p.request_id=i.request_id AND p.order_item_id=i.order_item_id)) AS complete",
          [record.id],
        );
        if (!evidence?.complete) {
          await rollback(client);
          return reply.code(409).send({ message: "Front and back photos are required before approval." });
        }
      }
      let replacement = null;
      if (action === "approve" && record.kind === "exchange") {
        if (shippingMinor === undefined) {
          await rollback(client);
          return reply.code(400).send({ message: "Confirm the courier charge before creating the replacement order." });
        }
        replacement = await createReplacementOrder(client, record, shippingMinor);
        if (!replacement) {
          await rollback(client);
          return reply.code(409).send({ message: "Replacement stock has changed. Decline the request or wait for stock before approving." });
        }
      }
      let issued = 0n;
      let restored = 0n;
      let reward = 0n;
      if (settleAsCredit || (action === "complete" && hasRefund && record.refund_method === "circle_credit")) {
        const rules = (await client.query(
          "SELECT refund_to_credit,exchange_to_credit FROM circle_membership_settings WHERE id FOR SHARE",
        )).rows[0];
        if (!creditEnabled || admin.role !== "owner" || action !== "complete" || !hasRefund ||
            !(record.kind === "refund" ? rules?.refund_to_credit : rules?.exchange_to_credit)) {
          await rollback(client);
          return reply.code(409).send({ message: "Credit settlement is unavailable for this request." });
        }
        issued = BigInt(record.refund_minor!);
        if (record.refund_method === "circle_credit") {
          reward = (issued * BigInt(record.refund_reward_basis_points) + 5000n) / 10000n;
        }
      }
      if (action === "complete") {
        const allocation = (await client.query(
          "SELECT COALESCE(sum(wallet_restore_minor),0)::text AS amount FROM order_return_items WHERE request_id=$1", [record.id],
        )).rows[0];
        restored = BigInt(allocation.amount);
        if (restored || issued) await lockWallet(client, record.customer_id);
        if (restored) await recordCredit(client, {
          customerId: record.customer_id, delta: restored, kind: "reversed", source: "checkout",
          reason: "Store credit restored on returned items", returnId: record.id, adminId: admin.id,
        });
        if (issued) await recordCredit(client, {
          customerId: record.customer_id, delta: issued, kind: "issued", source: record.kind,
          reason: "Approved " + record.kind + " settled as store credit", returnId: record.id, adminId: admin.id,
        });
        if (reward) await recordCredit(client, {
          customerId: record.customer_id, delta: reward, kind: "issued", source: "promotion",
          reason: "WA Circle refund choice reward", returnId: record.id, adminId: admin.id,
        });
      }
      await client.query(
        `UPDATE order_return_requests SET status=$2, admin_note=$3,
          replacement_order_id=COALESCE($4,replacement_order_id), shipping_minor=COALESCE($5,shipping_minor),
          refund_minor=CASE WHEN $7='inspect_fail' THEN NULL WHEN $9::bigint>0 THEN 0 ELSE COALESCE($6,refund_minor) END,
          store_credit_issued_minor=store_credit_issued_minor+$9::bigint,
          replacement_expires_at=CASE WHEN $4::uuid IS NOT NULL THEN (
            SELECT clock_timestamp()+make_interval(hours => hours) FROM replacement_expiry_policy WHERE id AND enabled
          ) ELSE replacement_expires_at END,
          received_at=CASE WHEN $7='receive' THEN now() ELSE received_at END,
          inspected_at=CASE WHEN $7 IN ('inspect_pass','inspect_fail') THEN now() ELSE inspected_at END,
          inspection_passed=CASE WHEN $7='inspect_pass' THEN true WHEN $7='inspect_fail' THEN false ELSE inspection_passed END,
          refund_authorized_at=CASE WHEN $7='authorize_refund' THEN now() ELSE refund_authorized_at END,
          refund_authorized_by=CASE WHEN $7='authorize_refund' THEN $8 ELSE refund_authorized_by END,
          completed_at=CASE WHEN $7='complete' THEN now() ELSE completed_at END,
          updated_at=now() WHERE id=$1`,
        [record.id, status, note, replacement?.orderId ?? null, replacement ? shippingMinor : null,
          replacement?.unusedCredit.toString() ?? (record.kind === "refund" ? record.credit_minor : null), action, admin.id, issued.toString()],
      );
      await client.query(
        "INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_id,reason,metadata) VALUES ($1,$2,'order_return_request',$3,$4,$5)",
        [admin.id, "return." + action, record.id, note, JSON.stringify({ status, restocked: restock, damage:parsed.data.damage, issuedCreditMinor: issued.toString(), restoredCreditMinor: restored.toString(), cancelledReplacementId: action === "inspect_fail" ? record.replacement_order_id : null })],
      );
      await client.query("COMMIT");
      return { status, replacementOrderId: replacement?.orderId ?? record.replacement_order_id, testOnly: true };
    } catch (error) {
      await rollback(client);
      throw error;
    } finally {
      client.release();
    }
  });
}
