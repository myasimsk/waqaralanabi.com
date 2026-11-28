import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const singleLine = (min: number, max: number) =>
  z.string().trim().min(min).max(max).regex(/^[^\r\n]+$/u);
const copy = z.object({
  announcement: singleLine(3, 80),
  firstLine: singleLine(2, 22),
  secondLine: singleLine(2, 18),
  accent: singleLine(2, 14),
});
const fields = `announcement, hero_first_line AS "firstLine",
  hero_second_line AS "secondLine", hero_accent AS accent, revised_at AS "revisedAt"`;

export async function storefrontContentRoutes(app: FastifyInstance) {
  app.get("/storefront/content", async () => {
    const { rows } = await db.query("SELECT " + fields + " FROM storefront_content WHERE id");
    return { content: rows[0] };
  });

  app.patch("/admin/storefront/content", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager"].includes(admin.role)) {
      return reply.code(403).send({ message: "Only owners and managers can edit storefront copy." });
    }
    const parsed = copy.extend({ revisedAt: z.iso.datetime({ offset: true }) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Check the text lengths and reload the editor if needed." });
    const { announcement, firstLine, secondLine, accent, revisedAt } = parsed.data;
    const { rows } = await db.query(
      `WITH updated AS (
        UPDATE storefront_content SET announcement=$1,hero_first_line=$2,hero_second_line=$3,
          hero_accent=$4,revised_at=GREATEST(date_trunc('milliseconds',clock_timestamp()),
            date_trunc('milliseconds',revised_at)+interval '1 millisecond')
        WHERE id AND date_trunc('milliseconds',revised_at)=$5::timestamptz
        RETURNING *
      ), audited AS (
        INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,reason)
        SELECT $6,'storefront.copy_updated','storefront_content','Preview copy published' FROM updated
      )
      SELECT ${fields} FROM updated`,
      [announcement, firstLine, secondLine, accent, revisedAt, admin.id],
    );
    if (!rows.length) return reply.code(409).send({ message: "The copy changed while you were editing. Reload the editor and try again." });
    return { content: rows[0] };
  });
}
