import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { env } from "../config/env.js";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";
import { requireAdmin } from "./admin.js";

export const creditEnabled = env.PREVIEW_CHECKOUT_ENABLED && env.PREVIEW_STORE_CREDIT_ENABLED;

export async function lockWallet(client: PoolClient, customerId: string) {
  await client.query("INSERT INTO store_credit_wallets (customer_id) VALUES ($1) ON CONFLICT DO NOTHING", [customerId]);
  const result = await client.query<{ balance: string }>(
    "SELECT balance_minor::text AS balance FROM store_credit_wallets WHERE customer_id=$1 FOR UPDATE", [customerId],
  );
  return BigInt(result.rows[0]!.balance);
}

type Entry = {
  customerId: string;
  delta: bigint;
  kind: "issued" | "adjusted" | "redeemed" | "reversed";
  source: "promotion" | "refund" | "exchange" | "checkout";
  reason: string;
  orderId?: string;
  returnId?: string;
  adminId?: string;
  operationId?: string;
};

// Call under the wallet row lock in the same transaction as the source operation.
export async function recordCredit(client: PoolClient, entry: Entry) {
  await client.query(
    `INSERT INTO store_credit_entries
       (customer_id,delta_minor,kind,source,reason,order_id,return_id,admin_id,operation_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [entry.customerId, entry.delta.toString(), entry.kind, entry.source, entry.reason,
      entry.orderId, entry.returnId, entry.adminId, entry.operationId],
  );
  await client.query("UPDATE store_credit_wallets SET balance_minor=balance_minor+$2 WHERE customer_id=$1",
    [entry.customerId, entry.delta.toString()]);
}

export async function reverseOrderCredit(client: PoolClient, orderId: string, adminId: string) {
  const redeemed = (await client.query<{ customer_id: string; delta_minor: string }>(
    "SELECT customer_id, delta_minor::text FROM store_credit_entries WHERE order_id=$1 AND kind='redeemed'", [orderId],
  )).rows[0];
  if (!redeemed) return false;
  await lockWallet(client, redeemed.customer_id);
  await recordCredit(client, {
    customerId: redeemed.customer_id, delta: -BigInt(redeemed.delta_minor),
    kind: "reversed", source: "checkout", reason: "Order cancelled", orderId, adminId,
  });
  return true;
}

const paging = z.object({ offset: z.coerce.number().int().min(0).max(10000).default(0) });
const operation = z.object({
  operationId: z.uuid(),
  action: z.enum(["issue","add","subtract"]),
  amountMinor: z.number().int().positive().max(2_000_000_000),
  reason: z.string().trim().min(5).max(500),
});
async function wallet(customerId: string, offset: number) {
  const result = await db.query(
    `SELECT COALESCE((SELECT balance_minor::text FROM store_credit_wallets WHERE customer_id=$1),'0') AS "balanceMinor",
       EXISTS(SELECT FROM customers c JOIN newsletter_subscribers n USING(email_normalized)
         WHERE c.id=$1 AND n.status='active' AND n.checkout) AS "checkoutReminders",
       COALESCE((
         SELECT jsonb_agg(to_jsonb(history) ORDER BY history.created_at DESC,history.id DESC) FROM (
           SELECT e.id,e.kind,e.source,e.delta_minor::text AS "deltaMinor",e.reason,e.created_at,o.order_number
           FROM store_credit_entries e LEFT JOIN orders o ON o.id=e.order_id
           WHERE e.customer_id=$1 ORDER BY e.created_at DESC,e.id DESC LIMIT 51 OFFSET $2
         ) history
       ),'[]'::jsonb) AS entries`, [customerId, offset],
  );
  const { balanceMinor, entries } = result.rows[0];
  return { balanceMinor, checkoutReminders:result.rows[0].checkoutReminders, entries: entries.slice(0, 50), hasMore: entries.length > 50, enabled: creditEnabled };
}

export async function storeCreditRoutes(app: FastifyInstance) {
  app.get("/account/store-credit", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const customerId = await requireCustomer(request, reply);
    if (!customerId) return;
    const query = paging.safeParse(request.query);
    if (!query.success) return reply.code(400).send({ message: "Invalid history page." });
    return wallet(customerId, query.data.offset);
  });

  app.get<{ Params: { id: string } }>("/admin/customers/:id/store-credit", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can access customer wallets." });
    const query = paging.safeParse(request.query);
    if (!z.uuid().safeParse(request.params.id).success || !query.success) return reply.code(400).send({ message: "Invalid customer or history page." });
    return wallet(request.params.id, query.data.offset);
  });

  app.post<{ Params: { id: string } }>("/admin/customers/:id/store-credit", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can adjust customer wallets." });
    if (!creditEnabled) return reply.code(409).send({ message: "Simulated store credit is disabled." });
    const customerId = request.params.id;
    const input = operation.safeParse(request.body);
    if (!z.uuid().safeParse(customerId).success || !input.success) {
      return reply.code(400).send({ message: "Enter an amount and a reason of at least five characters." });
    }
    const { operationId, amountMinor, reason, action } = input.data;
    const delta = BigInt(action === "subtract" ? -amountMinor : amountMinor);
    const kind = action === "issue" ? "issued" : "adjusted";
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 52))", [operationId]);
      const existing = (await client.query(
        "SELECT customer_id,delta_minor::text,reason,kind FROM store_credit_entries WHERE operation_id=$1", [operationId],
      )).rows[0];
      if (existing) {
        await client.query("ROLLBACK");
        if (existing.customer_id === customerId && existing.delta_minor === delta.toString() && existing.reason === reason && existing.kind === kind) return { recorded: true };
        return reply.code(409).send({ message: "This adjustment reference has already been used." });
      }
      const customer = await client.query(
        "SELECT id FROM customers WHERE id=$1 AND status='active' AND email_normalized ~ '@example\\.(test|invalid)$' FOR SHARE", [customerId],
      );
      if (!customer.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ message: "An active synthetic customer is required." });
      }
      const balance = await lockWallet(client, customerId);
      if (balance + delta < 0n) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ message: "The adjustment exceeds the available balance." });
      }
      await recordCredit(client, { customerId, delta, kind, source: "promotion", reason, operationId, adminId: admin.id });
      await client.query(
        `INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata)
         VALUES ($1,$2,'customer',$3,$4,$5::jsonb)`,
        [admin.id, "store_credit." + action, customerId, reason, JSON.stringify({ operationId, deltaMinor: delta.toString() })],
      );
      await client.query("COMMIT");
      return reply.code(201).send({ recorded: true });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
}
