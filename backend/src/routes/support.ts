import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireCustomer } from "./account.js";
import { requireAdmin } from "./admin.js";

const message = z.string().trim().min(2).max(3000);
const create = z.object({ subject: z.string().trim().min(5).max(120), body: message });
const replySchema = z.object({ body: message });
const ticketId = z.string().uuid();
const rateLimit = { config: { rateLimit: { max: 15, timeWindow: "15 minutes" } } };
const listing = `
  SELECT t.id, t.subject, t.status, t.created_at, t.updated_at,
    EXISTS(SELECT FROM support_messages m WHERE m.ticket_id=t.id
      AND m.author='staff' AND m.created_at>t.customer_read_at) AS unread
  FROM support_tickets t
`;
const messages = `
  SELECT id::text, author, body, created_at
  FROM support_messages WHERE ticket_id=$1 ORDER BY id DESC LIMIT 100
`;

export async function customerSupportRoutes(app: FastifyInstance) {
  app.get("/", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const result = await db.query(listing + " WHERE t.customer_id=$1 ORDER BY t.updated_at DESC,t.id LIMIT 50", [customer]);
    return { tickets: result.rows };
  });

  app.post("/", rateLimit, async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const parsed = create.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Enter a subject and a message." });
    const result = await db.query(
      `WITH ticket AS (
        INSERT INTO support_tickets (customer_id, subject) VALUES ($1, $2) RETURNING id
      )
      INSERT INTO support_messages (ticket_id, author, body)
      SELECT id, 'customer', $3 FROM ticket RETURNING ticket_id AS id`,
      [customer, parsed.data.subject, parsed.data.body],
    );
    return reply.code(201).send({ id: result.rows[0].id });
  });

  app.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = ticketId.safeParse(request.params.id);
    if (!id.success) return reply.code(404).send({ message: "Ticket not found." });
    const [ticket, history] = await Promise.all([
      db.query("SELECT id, subject, status FROM support_tickets WHERE id=$1 AND customer_id=$2", [id.data, customer]),
      db.query(messages.replace("WHERE ticket_id=$1", "WHERE ticket_id=$1 AND EXISTS (SELECT FROM support_tickets WHERE id=$1 AND customer_id=$2)"), [id.data, customer]),
    ]);
    if (!ticket.rowCount) return reply.code(404).send({ message: "Ticket not found." });
    return { ticket: ticket.rows[0], messages: history.rows.reverse() };
  });

  app.post<{ Params: { id: string } }>("/:id/read", async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = ticketId.safeParse(request.params.id);
    const seen = z.object({ messageId: z.string().regex(/^[0-9]{1,19}$/) }).safeParse(request.body);
    if (!id.success || !seen.success || BigInt(seen.data.messageId) > 9223372036854775807n) {
      return reply.code(400).send({ message: "Invalid ticket or message." });
    }
    const result = await db.query(
      `UPDATE support_tickets t SET customer_read_at=GREATEST(t.customer_read_at,m.created_at)
       FROM support_messages m WHERE t.id=$1 AND t.customer_id=$2 AND m.ticket_id=t.id AND m.id=$3`,
      [id.data, customer, seen.data.messageId],
    );
    if (!result.rowCount) return reply.code(404).send({ message: "Message not found." });
    return { read: true };
  });

  app.post<{ Params: { id: string } }>("/:id/messages", rateLimit, async (request, reply) => {
    const customer = await requireCustomer(request, reply);
    if (!customer) return;
    const id = ticketId.safeParse(request.params.id);
    const parsed = replySchema.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ message: "Enter a valid reply." });
    const result = await db.query(
      `WITH ticket AS (
        UPDATE support_tickets SET updated_at=clock_timestamp()
        WHERE id=$1 AND customer_id=$2 AND status='open' RETURNING id
      )
      INSERT INTO support_messages (ticket_id, author, body, created_at)
      SELECT id,'customer',$3,clock_timestamp() FROM ticket RETURNING id`,
      [id.data, customer, parsed.data.body],
    );
    if (!result.rowCount) return reply.code(404).send({ message: "Open ticket not found." });
    return reply.code(201).send({ sent: true });
  });
}

export async function adminSupportRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (admin && !["owner", "manager", "support"].includes(admin.role)) {
      await reply.code(403).send({ message: "Support access is restricted." });
    }
  });

  app.get("/", async (request, reply) => {
    const filters = z.object({ status: z.enum(["open", "closed", "all"]).default("open"),
      offset: z.coerce.number().int().min(0).max(100_000).default(0) }).safeParse(request.query);
    if (!filters.success) return reply.code(400).send({ message: "Choose a valid ticket status." });
    const result = await db.query(listing + `
      WHERE ($1='all' OR t.status=$1) ORDER BY t.updated_at DESC,t.id LIMIT 51 OFFSET $2`,
      [filters.data.status, filters.data.offset],
    );
    return { tickets: result.rows.slice(0, 50), hasMore: result.rows.length > 50 };
  });

  app.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const id = ticketId.safeParse(request.params.id);
    if (!id.success) return reply.code(404).send({ message: "Ticket not found." });
    const [ticket, history] = await Promise.all([
      db.query(`SELECT t.id,t.subject,t.status,c.full_name
        FROM support_tickets t JOIN customers c ON c.id=t.customer_id WHERE t.id=$1`, [id.data]),
      db.query(messages, [id.data]),
    ]);
    if (!ticket.rowCount) return reply.code(404).send({ message: "Ticket not found." });
    return { ticket: ticket.rows[0], messages: history.rows.reverse() };
  });

  app.post<{ Params: { id: string } }>("/:id/messages", rateLimit, async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const id = ticketId.safeParse(request.params.id);
    const parsed = replySchema.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ message: "Enter a valid reply." });
    const result = await db.query(
      `WITH ticket AS (
        UPDATE support_tickets SET updated_at=clock_timestamp()
        WHERE id=$1 AND status='open' RETURNING id,updated_at
      )
      INSERT INTO support_messages (ticket_id,author,admin_user_id,body,created_at)
      SELECT id,'staff',$2,$3,updated_at FROM ticket RETURNING id`,
      [id.data, admin.id, parsed.data.body],
    );
    if (!result.rowCount) return reply.code(404).send({ message: "Open ticket not found." });
    return reply.code(201).send({ sent: true });
  });

  app.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const id = ticketId.safeParse(request.params.id);
    const parsed = z.object({ status: z.enum(["open", "closed"]) }).safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ message: "Choose a valid ticket status." });
    const result = await db.query(
      "UPDATE support_tickets SET status=$2,updated_at=now() WHERE id=$1 RETURNING status",
      [id.data, parsed.data.status],
    );
    if (!result.rowCount) return reply.code(404).send({ message: "Ticket not found." });
    return result.rows[0];
  });
}
