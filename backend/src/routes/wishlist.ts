import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";

export async function wishlistRoutes(app: FastifyInstance) {
  app.get("/", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const { rows } = await db.query(
      `SELECT p.id,p.name,p.price_minor,p.currency,p.is_active,
        p.is_active AND EXISTS(SELECT FROM product_variants v WHERE v.product_id=p.id
          AND v.is_active AND v.stock_on_hand>v.reserved_quantity) AS available
       FROM customer_wishlist w JOIN catalog_products p ON p.id=w.product_id
       WHERE w.customer_id=$1 ORDER BY w.created_at DESC,p.id`, [customer],
    );
    return { products: rows };
  });

  app.post<{ Params: { id: string } }>("/:id", {
    config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) return reply.code(404).send({ message: "Product unavailable." });
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM customers WHERE id=$1 FOR UPDATE", [customer]);
      const result = await client.query<{ saved: boolean; available: boolean; room: boolean }>(
        `SELECT EXISTS(SELECT FROM customer_wishlist WHERE customer_id=$1 AND product_id=$2) AS saved,
          EXISTS(SELECT FROM catalog_products WHERE id=$2 AND is_active) AS available,
          (SELECT count(*) FROM customer_wishlist WHERE customer_id=$1)<100 AS room`,
        [customer, id.data],
      );
      const row = result.rows[0]!;
      if (!row.saved && row.available && row.room) {
        await client.query("INSERT INTO customer_wishlist (customer_id,product_id) VALUES ($1,$2)", [customer,id.data]);
      }
      await client.query("COMMIT");
      if (row.saved) return { saved: true };
      if (!row.available) return reply.code(404).send({ message: "Product unavailable." });
      if (!row.room) return reply.code(409).send({ message: "Your wishlist holds 100 pieces. Remove one to add another." });
      return { saved: true };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });

  app.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) return reply.code(404).send({ message: "Product unavailable." });
    await db.query("DELETE FROM customer_wishlist WHERE customer_id=$1 AND product_id=$2", [customer,id.data]);
    return { saved: false };
  });
}
