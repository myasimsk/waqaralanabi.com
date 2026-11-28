import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const tier = z.object({
  name: z.string().trim().min(2).max(40),
  minimumPoints: z.number().int().min(0).max(1_000_000_000),
  benefits: z.string().trim().max(500),
});
const settings = z.object({
  tiers: z.array(tier).max(5),
  revision: z.number().int().positive(),
}).refine(({ tiers }) => {
  if (!tiers.length) return true;
  return tiers[0]?.minimumPoints === 0 &&
    new Set(tiers.map(item => item.name.toLowerCase())).size === tiers.length &&
    tiers.every((item, i) => i === 0 || item.minimumPoints > tiers[i - 1]!.minimumPoints);
}, { message: "Use unique names and increasing points thresholds, starting at zero." });

export async function circleRoutes(app: FastifyInstance): Promise<void> {
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can manage WA Circle." });
    const result = await db.query("SELECT tiers, revision FROM circle_membership_settings WHERE id");
    return result.rows[0];
  });

  app.patch("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can manage WA Circle." });
    const input = settings.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ message: "Enter unique tier names and increasing whole-number thresholds, starting at zero." });
    const result = await db.query(
      "UPDATE circle_membership_settings SET tiers=$1::jsonb, revision=revision+1 WHERE id AND revision=$2 RETURNING tiers, revision",
      [JSON.stringify(input.data.tiers), input.data.revision],
    );
    if (!result.rowCount) return reply.code(409).send({ message: "WA Circle settings changed. Reopen this panel before saving again." });
    return result.rows[0];
  });
}
