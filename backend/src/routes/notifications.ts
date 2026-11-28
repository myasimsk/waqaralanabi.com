import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";

export async function notificationRoutes(app: FastifyInstance) {
  app.get("/", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const { rows } = await db.query(
      `SELECT id, category, summary, created_at, read_at
       FROM customer_notifications WHERE customer_id=$1
       ORDER BY created_at DESC,id LIMIT 50`, [customer],
    );
    return { notifications: rows };
  });

  app.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) return reply.code(404).send({ message: "Update not found." });
    const result = await db.query(
      `UPDATE customer_notifications SET read_at=COALESCE(read_at,now())
       WHERE customer_id=$1 AND id=$2 RETURNING read_at`, [customer,id.data],
    );
    if (!result.rowCount) return reply.code(404).send({ message: "Update not found." });
    return result.rows[0];
  });
}
