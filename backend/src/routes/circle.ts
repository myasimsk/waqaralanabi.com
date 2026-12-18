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
  refundRewardEnabled: z.boolean().optional(),
  refundRewardBasisPoints: z.number().int().min(0).max(10000).optional(),
  refundToCredit: z.boolean().optional(),
  exchangeToCredit: z.boolean().optional(),
  revision: z.number().int().positive(),
  earnSpendMinor: z.number().int().positive().max(1_000_000_000).nullable().optional(),
  redeemValueMinor: z.number().int().positive().max(1_000_000_000).nullable().optional(),
}).refine(({ tiers }) => {
  if (!tiers.length) return true;
  return tiers[0]?.minimumPoints === 0 &&
    new Set(tiers.map(item => item.name.toLowerCase())).size === tiers.length &&
    tiers.every((item, i) => i === 0 || item.minimumPoints > tiers[i - 1]!.minimumPoints);
}, { message: "Use unique names and increasing points thresholds starting at zero, and positive amounts for any draft rates." });

const columns = 'tiers, revision, earn_spend_minor AS "earnSpendMinor", redeem_value_minor AS "redeemValueMinor", earning_enabled AS "earningEnabled", refund_to_credit AS "refundToCredit", exchange_to_credit AS "exchangeToCredit", refund_reward_enabled AS "refundRewardEnabled", refund_reward_basis_points AS "refundRewardBasisPoints"';

export async function circleRoutes(app: FastifyInstance): Promise<void> {
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can manage WA Circle." });
    const result = await db.query(`SELECT ${columns} FROM circle_membership_settings WHERE id`);
    return result.rows[0];
  });

  app.patch("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (admin.role !== "owner") return reply.code(403).send({ message: "Only the owner can manage WA Circle." });
    const input = settings.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ message: "Enter unique tier names and increasing whole-number thresholds starting at zero, and positive amounts for any draft rates." });
    const result = await db.query(
      `WITH changed AS (UPDATE circle_membership_settings
         SET tiers=$1::jsonb, revision=revision+1,
             earn_spend_minor=CASE WHEN $3 THEN $4 ELSE earn_spend_minor END,
             redeem_value_minor=CASE WHEN $5 THEN $6 ELSE redeem_value_minor END,
             refund_to_credit=COALESCE($7,refund_to_credit), exchange_to_credit=COALESCE($8,exchange_to_credit),
             refund_reward_enabled=COALESCE($9,refund_reward_enabled),
             refund_reward_basis_points=COALESCE($10,refund_reward_basis_points),
             earning_enabled=CASE WHEN $3 AND earn_spend_minor IS DISTINCT FROM $4 THEN false ELSE earning_enabled END
       WHERE id AND revision=$2 RETURNING ${columns}), logged AS (
         INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,reason,metadata)
         SELECT $11,'circle.settings_saved','membership','Owner updated preview settings',
           jsonb_build_object('revision',revision,'tiers',jsonb_array_length(tiers),'earningEnabled',"earningEnabled") FROM changed
       ) SELECT * FROM changed`,
      [JSON.stringify(input.data.tiers), input.data.revision,
        input.data.earnSpendMinor !== undefined, input.data.earnSpendMinor ?? null,
        input.data.redeemValueMinor !== undefined, input.data.redeemValueMinor ?? null,
        input.data.refundToCredit ?? null, input.data.exchangeToCredit ?? null,
        input.data.refundRewardEnabled ?? null, input.data.refundRewardBasisPoints ?? null,admin.id],
    );
    if (!result.rowCount) return reply.code(409).send({ message: "WA Circle settings changed. Reopen this panel before saving again." });
    return result.rows[0];
  });
}
