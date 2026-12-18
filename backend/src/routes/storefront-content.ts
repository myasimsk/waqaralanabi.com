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
const editorial = z.object({
  seoTitle:z.string().trim().max(70).optional(),
  seoDescription:z.string().trim().max(160).optional(),
  rackLead:z.enum(["polo","pleated-trousers"]).optional(),
  looks:z.array(z.object({title:z.string().trim().max(22),product:z.uuid().nullable(),photo:z.uuid().nullable()})).length(3).optional(),
  story:z.string().trim().max(900), footer:z.string().trim().max(150), contact:z.union([z.email(),z.literal("")]),
  social:z.union([z.url({protocol:/^https$/}),z.literal("")]), banner:z.string().trim().max(140),
  collection:z.enum(["All","Men","Women","Unisex"]), heroPhoto:z.uuid().nullable(),
  faqs:z.array(z.object({question:singleLine(2,160),answer:z.string().trim().min(2).max(800)})).max(12),
});
const drafts = z.object({privacy:z.string().trim().max(12000),terms:z.string().trim().max(12000)});
const fields = `announcement, hero_first_line AS "firstLine",
  hero_second_line AS "secondLine", hero_accent AS accent, editorial, revised_at AS "revisedAt"`;

export async function storefrontContentRoutes(app: FastifyInstance) {
  app.get("/storefront/content", async () => {
    const { rows } = await db.query("SELECT " + fields + " FROM storefront_content WHERE id");
    const active=(await db.query(`SELECT a.banner,a.collection,p.id AS product,p.name FROM preview_campaigns a
      LEFT JOIN catalog_products p ON p.id=a.product_id AND p.is_active AND (a.collection='All' OR a.collection=p.category)
      WHERE a.enabled AND (now() AT TIME ZONE 'Asia/Karachi')::date BETWEEN a.starts AND a.ends
      AND (a.code IS NULL OR EXISTS(SELECT FROM preview_discounts d WHERE d.code=a.code AND d.enabled AND d.uses<d.max_uses
        AND (now() AT TIME ZONE 'Asia/Karachi')::date BETWEEN d.starts AND d.ends))`)).rows[0];
    const content=rows[0];
    if(active&&content)content.editorial={...content.editorial,banner:active.banner,collection:active.collection,featured:active.product,featuredName:active.name};
    return { content };
  });

  app.get("/admin/storefront/content", async (request,reply)=>{
    const admin=await requireAdmin(request,reply);
    if(!admin)return;
    if(!["owner","manager"].includes(admin.role))return reply.code(403).send({message:"Content editing access is required."});
    const {rows}=await db.query("SELECT "+fields+', policy_drafts AS "policyDrafts" FROM storefront_content WHERE id');
    return {content:rows[0],editorVersion:2};
  });
  app.patch("/admin/storefront/content", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner", "manager"].includes(admin.role)) {
      return reply.code(403).send({ message: "Only owners and managers can edit storefront copy." });
    }
    const parsed = copy.extend({ editorial:editorial.optional(),policyDrafts:drafts.optional(), revisedAt: z.iso.datetime({ offset: true }) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Check the text lengths and reload the editor if needed." });
    const { announcement, firstLine, secondLine, accent, revisedAt } = parsed.data;
    const looks=parsed.data.editorial?.looks;
    if(looks){
      for(const look of looks){
        if(!look.product&&!look.photo)continue;
        const valid=await db.query(
          `SELECT p.id FROM catalog_products p WHERE p.id=$1 AND p.is_active
           AND ($2::uuid IS NULL OR EXISTS(SELECT 1 FROM catalog_photos f WHERE f.product_id=p.id AND f.id=$2))`,
          [look.product,look.photo]);
        if(!valid.rowCount)return reply.code(400).send({message:"Choose a published piece and a photograph from its own gallery."});
      }
    }
    if (parsed.data.editorial?.heroPhoto) {
      const valid=await db.query("SELECT 1 FROM catalog_photos f JOIN catalog_products p ON p.id=f.product_id WHERE f.id=$1 AND p.is_active",[parsed.data.editorial.heroPhoto]);
      if(!valid.rowCount)return reply.code(400).send({message:"Select a photograph from a published product."});
    }
    const { rows } = await db.query(
      `WITH updated AS (
        UPDATE storefront_content SET announcement=$1,hero_first_line=$2,hero_second_line=$3,
          hero_accent=$4,editorial=editorial || COALESCE($7::jsonb,'{}'::jsonb),policy_drafts=COALESCE($8::jsonb,policy_drafts),revised_at=GREATEST(date_trunc('milliseconds',clock_timestamp()),
            date_trunc('milliseconds',revised_at)+interval '1 millisecond')
        WHERE id AND date_trunc('milliseconds',revised_at)=$5::timestamptz
        RETURNING *
      ), audited AS (
        INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,reason)
        SELECT $6,'storefront.copy_updated','storefront_content','Preview copy published' FROM updated
      )
      SELECT ${fields} FROM updated`,
      [announcement, firstLine, secondLine, accent, revisedAt, admin.id,parsed.data.editorial??null,parsed.data.policyDrafts??null],
    );
    if (!rows.length) return reply.code(409).send({ message: "The copy changed while you were editing. Reload the editor and try again." });
    return { content: rows[0] };
  });
}
