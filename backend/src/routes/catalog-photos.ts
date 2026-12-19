import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { readCatalogOriginal, saveCatalogOriginal } from "../media/catalog-originals.js";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";

const MAX_PRODUCT_PHOTOS=16;
const productIdSchema = z.object({ productId: z.string().uuid() });
const photoIdSchema = productIdSchema.extend({ photoId: z.string().uuid() });
export const catalogPhotoSchema = z.object({
  mime: z.enum(["image/jpeg","image/png","image/webp"]),
  data: z.base64().min(24).max(1_398_104),
  variantId: z.string().uuid().nullable().optional(),
  colour: z.string().trim().min(1).max(80).nullable().optional(),
  alt: z.string().trim().min(2).max(160),
});
export async function matchesCatalogImage(bytes: Buffer, mime: string) {
  if (bytes.length < 16 || bytes.length > 1_048_576) return false;
  try {
    const image = sharp(bytes, { limitInputPixels: 24_000_000, failOn:"error" });
    const metadata = await image.metadata();
    if (`image/${metadata.format}` !== mime || (metadata.pages ?? 1) > 1) return false;
    await image.resize({width:1,height:1,fit:"inside"}).raw().toBuffer();
    return true;
  } catch {
    return false;
  }
}

export async function catalogPhotoRoutes(app: FastifyInstance) {
  app.get<{ Params: { photoId: string }; Querystring: { size?: string } }>("/catalog/photos/:photoId", async (request, reply) => {
    const id = z.uuid().safeParse(request.params.photoId);
    const size = z.enum(["thumb","card"]).optional().safeParse(request.query.size);
    if (!id.success || !size.success) return reply.code(404).send({ message: "Photo not found." });
    const column = size.data === "thumb" ? "thumbnail_webp" : "card_webp";
    const result = await db.query(
      `SELECT f.mime_type, f.original_key, CASE WHEN $2 AND f.${column} IS NOT NULL THEN NULL ELSE f.photo_bytes END AS original,
       CASE WHEN $2 THEN f.${column} END AS derivative FROM catalog_photos f JOIN catalog_products p ON p.id=f.product_id
       WHERE f.id=$1 AND p.is_active`, [id.data, Boolean(size.data)],
    );
    const photo = result.rows[0];
    if (!photo) return reply.code(404).send({ message: "Photo not found." });
    let derivative: Buffer | null = photo.derivative;
    const original = derivative ? null : await readCatalogOriginal(photo.original, photo.original_key);
    if (size.data && !derivative) {
      // Original bytes stay available for zoom and older catalogue images.
      try {
        derivative = await sharp(original!, { limitInputPixels: 24_000_000 })
          .rotate().resize({ width: size.data === "thumb" ? 160 : 640, height:size.data === "thumb" ? 240 : 960, fit:"inside", withoutEnlargement:true })
          .webp({quality:82}).toBuffer();
      } catch {
        derivative = null;
      }
      if (derivative) {
        // A replacement during encoding must never inherit the old derivative.
        await db.query(`UPDATE catalog_photos SET ${column}=$2 WHERE id=$1 AND photo_bytes IS NOT DISTINCT FROM $3 AND original_key IS NOT DISTINCT FROM $4 AND ${column} IS NULL`,
          [id.data, derivative, photo.original, photo.original_key]);
      }
    }
    const bytes: Buffer = derivative ?? original!;
    const etag = '"' + createHash("sha256").update(bytes).digest("hex") + '"';
    reply.header("Cache-Control","private, no-cache, must-revalidate").header("ETag",etag)
      .header("X-Content-Type-Options","nosniff");
    if (request.headers["if-none-match"] === etag) return reply.code(304).send();
    return reply.type(derivative ? "image/webp" : photo.mime_type).send(bytes);
  });

  app.get("/admin/inventory/products/:productId/photos/:photoId", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Product editing access is required." });
    const ids = photoIdSchema.safeParse(request.params);
    if (!ids.success) return reply.code(404).send({ message: "Photo not found." });
    const result = await db.query("SELECT mime_type, photo_bytes, original_key FROM catalog_photos WHERE id=$1 AND product_id=$2",
      [ids.data.photoId, ids.data.productId]);
    const photo = result.rows[0];
    if (!photo) return reply.code(404).send({ message: "Photo not found." });
    return reply.type(photo.mime_type).header("Cache-Control","private, no-store")
      .header("X-Content-Type-Options","nosniff").send(await readCatalogOriginal(photo.photo_bytes,photo.original_key));
  });

  app.post("/admin/inventory/products/:productId/photos", {
    bodyLimit: 1_410_000,
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Only owners and managers can upload photos." });
    const id = productIdSchema.safeParse(request.params);
    const input = catalogPhotoSchema.safeParse(request.body);
    if (!id.success || !input.success) return reply.code(400).send({ message: "Choose a JPEG, PNG or WebP up to 1 MB and enter an image description." });
    const bytes = Buffer.from(input.data.data,"base64");
    if (!await matchesCatalogImage(bytes,input.data.mime)) return reply.code(400).send({ message: "The file is not a supported image." });
    const stored = await saveCatalogOriginal(bytes,input.data.mime);
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const product = await client.query("SELECT id FROM catalog_products WHERE id=$1 FOR UPDATE",[id.data.productId]);
      if (!product.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ message: "Product not found." });
      }
      const variantId = input.data.variantId ?? null;
      let colour = input.data.colour ?? null;
      if (variantId) {
        const variant = await client.query<{colour:string}>("SELECT colour FROM product_variants WHERE product_id=$1 AND id=$2", [id.data.productId,variantId]);
        if (!variant.rowCount) {
          await client.query("ROLLBACK");
          return reply.code(400).send({ message: "Choose a variant belonging to this product." });
        }
        colour = variant.rows[0]!.colour;
      }
      if (colour) {
        const variant = await client.query("SELECT 1 FROM product_variants WHERE product_id=$1 AND colour=$2 LIMIT 1", [id.data.productId, colour]);
        if (!variant.rowCount) {
          await client.query("ROLLBACK");
          return reply.code(400).send({ message: "Choose an existing product colour." });
        }
      }
      const result = await client.query(
        `INSERT INTO catalog_photos (product_id,mime_type,photo_bytes,alt_text,colour,variant_id,original_key)
         SELECT $1,$2,$3,$4,$5,$6,$7 WHERE (SELECT count(*) FROM catalog_photos WHERE product_id=$1)<$8
         RETURNING id,alt_text,colour`, [id.data.productId,input.data.mime,stored.bytes,input.data.alt,colour,variantId,stored.key,MAX_PRODUCT_PHOTOS],
      );
      await client.query("COMMIT");
      if (!result.rowCount) return reply.code(409).send({ message: "This product already has sixteen uploaded preview photos." });
      return reply.code(201).send({ photo: result.rows[0] });
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>undefined);
      throw error;
    } finally {
      client.release();
    }
  });

  app.patch("/admin/inventory/products/:productId/photos", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Only owners and managers can edit photos." });
    const id = productIdSchema.safeParse(request.params);
    const input = z.object({ ids: z.array(z.string().uuid()).min(1).max(MAX_PRODUCT_PHOTOS) }).safeParse(request.body);
    if (!id.success||!input.success||new Set(input.data.ids).size!==input.data.ids.length) {
      return reply.code(400).send({ message: "Provide the complete photo order." });
    }
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM catalog_products WHERE id=$1 FOR UPDATE",[id.data.productId]);
      const found = await client.query<{id:string}>("SELECT id FROM catalog_photos WHERE product_id=$1 FOR UPDATE",[id.data.productId]);
      if(found.rows.length!==input.data.ids.length||found.rows.some(photo=>!input.data.ids.includes(photo.id))){
        await client.query("ROLLBACK");
        return reply.code(409).send({message:"Photos changed. Reload inventory before reordering."});
      }
      await client.query(`UPDATE catalog_photos f SET display_position=ordering.position
        FROM unnest($2::uuid[]) WITH ORDINALITY AS ordering(id,position)
        WHERE f.product_id=$1 AND f.id=ordering.id`, [id.data.productId,input.data.ids]);
      await client.query("COMMIT");
      return { saved:true };
    }catch(error){
      await client.query("ROLLBACK").catch(()=>undefined);
      throw error;
    }finally{client.release();}
  });

  app.put("/admin/inventory/products/:productId/photos/:photoId", {bodyLimit:1_410_000}, async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Only owners and managers can replace photos." });
    const id = photoIdSchema.safeParse(request.params);
    const input = catalogPhotoSchema.pick({mime:true,data:true,alt:true}).safeParse(request.body);
    if (!id.success||!input.success) return reply.code(400).send({message:"Choose a supported photo and enter a description."});
    const bytes=Buffer.from(input.data.data,"base64");
    if(!await matchesCatalogImage(bytes,input.data.mime))return reply.code(400).send({message:"The file is not a supported image."});
    const stored = await saveCatalogOriginal(bytes,input.data.mime);
    const result=await db.query(
      "UPDATE catalog_photos SET mime_type=$3,photo_bytes=$4,alt_text=$5,original_key=$6 WHERE product_id=$1 AND id=$2 RETURNING id",
      [id.data.productId,id.data.photoId,input.data.mime,stored.bytes,input.data.alt,stored.key],
    );
    if(!result.rowCount)return reply.code(404).send({message:"Photo not found."});
    return {saved:true};
  });

  app.delete("/admin/inventory/products/:productId/photos/:photoId", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!["owner","manager"].includes(admin.role)) return reply.code(403).send({ message: "Only owners and managers can remove photos." });
    const id = photoIdSchema.safeParse(request.params);
    if (!id.success) return reply.code(404).send({ message: "Photo not found." });
    const result = await db.query("DELETE FROM catalog_photos WHERE id=$1 AND product_id=$2", [id.data.photoId,id.data.productId]);
    if (!result.rowCount) return reply.code(404).send({ message: "Photo not found." });
    return { removed: true };
  });
}
