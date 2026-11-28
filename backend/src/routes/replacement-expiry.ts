import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const policy = z.object({ enabled: z.boolean(), hours: z.number().int().min(1).max(720) });

export async function replacementExpiryRoutes(app: FastifyInstance) {
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Owner access is required." });
    return (await db.query("SELECT enabled,hours FROM replacement_expiry_policy WHERE id")).rows[0];
  });

  app.patch("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Owner access is required." });
    const input = policy.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ message: "Enter an expiry window between 1 and 720 hours." });
    const result = await db.query(
      `WITH changed AS (
        UPDATE replacement_expiry_policy SET enabled=$1,hours=$2 WHERE id RETURNING enabled,hours
      ), audit AS (
        INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,metadata)
        SELECT $3,'replacement_expiry.settings','replacement_expiry_policy',to_jsonb(changed) FROM changed
      ) SELECT * FROM changed`, [input.data.enabled, input.data.hours, admin.id],
    );
    return result.rows[0];
  });
}

export async function expireLockedReplacement(client: PoolClient, requestId: string) {
  const candidate = (await client.query<{ order_id: string }>(
    `SELECT replacement_order_id AS order_id FROM order_return_requests
     WHERE id=$1 AND kind='exchange' AND status='approved' AND received_at IS NULL
     AND replacement_expires_at<=clock_timestamp() AND replacement_expired_at IS NULL`, [requestId],
  )).rows[0];
  if (!candidate) return false;
  const enabled = (await client.query("SELECT enabled FROM replacement_expiry_policy WHERE id FOR SHARE")).rows[0]?.enabled;
  if (!enabled) return false;
  const order = await client.query(
    `UPDATE orders SET status='cancelled',payment_status='failed',updated_at=now()
     WHERE id=$1 AND order_number LIKE 'WAT-%' AND status IN ('confirmed','processing')
       AND shipped_at IS NULL AND delivered_at IS NULL AND payment_status='pending' AND payment_method='cod'
     RETURNING id`, [candidate.order_id],
  );
  if (!order.rowCount) return false;
  const payment = await client.query(
    "UPDATE payments SET status='failed' WHERE order_id=$1 AND provider='cod' AND status='pending' AND paid_at IS NULL",
    [candidate.order_id],
  );
  const stock = await client.query(
    `WITH quantities AS (
       SELECT variant_id,sum(quantity)::int AS quantity FROM order_items WHERE order_id=$1 GROUP BY variant_id
     ), locked AS MATERIALIZED (
       SELECT v.id,q.quantity FROM quantities q JOIN product_variants v ON v.id=q.variant_id
       ORDER BY v.id FOR UPDATE OF v
     ), released AS (
       UPDATE product_variants v SET reserved_quantity=v.reserved_quantity-l.quantity,updated_at=now()
       FROM locked l WHERE v.id=l.id AND v.reserved_quantity>=l.quantity RETURNING v.id
     )
     SELECT (SELECT count(*) FROM released)=(SELECT count(*) FROM quantities)
       AND EXISTS (SELECT 1 FROM quantities) AS complete`, [candidate.order_id],
  );
  if (payment.rowCount !== 1 || !stock.rows[0]?.complete) {
    throw new Error("Replacement expiry could not safely close payment or release inventory");
  }
  const reason = "The return parcel was not received before the replacement reservation expired.";
  await client.query(
    `UPDATE order_return_requests SET status='declined',replacement_expired_at=now(),refund_minor=NULL,
       admin_note=$2,updated_at=now() WHERE id=$1`, [requestId,reason],
  );
  await client.query(
    `INSERT INTO admin_audit_logs(action,entity_type,entity_id,reason,metadata)
     VALUES ('return.replacement_expired','order_return_request',$1,$2,jsonb_build_object('replacementOrderId',$3::uuid))`,
    [requestId,reason,candidate.order_id],
  );
  return true;
}

export async function sweepReplacementExpiry(report: (error: unknown) => void) {
  const candidates = await db.query<{ id: string }>(
    `SELECT r.id FROM order_return_requests r JOIN orders o ON o.id=r.replacement_order_id
     WHERE r.kind='exchange' AND r.status='approved' AND r.received_at IS NULL
       AND r.replacement_expired_at IS NULL AND r.replacement_expires_at<=now()
       AND o.order_number LIKE 'WAT-%' AND o.status IN ('confirmed','processing')
       AND o.shipped_at IS NULL AND o.delivered_at IS NULL AND o.payment_status='pending' AND o.payment_method='cod'
       AND EXISTS (SELECT 1 FROM replacement_expiry_policy WHERE id AND enabled)
     ORDER BY r.replacement_expires_at,r.id LIMIT 50`,
  );
  for (const {id} of candidates.rows) {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT id FROM order_return_requests WHERE id=$1 FOR UPDATE SKIP LOCKED", [id]);
      if (locked.rowCount) await expireLockedReplacement(client,id);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      report(error);
    } finally {
      client.release();
    }
  }
}
