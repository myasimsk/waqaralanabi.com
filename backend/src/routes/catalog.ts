import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { catalogPhotoSchema, matchesCatalogImage } from "./catalog-photos.js";
import { saveCatalogOriginal } from "../media/catalog-originals.js";
import { requireAdmin } from "./admin.js";

const slugSchema = z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const specificationsSchema = z.object({
  fabric: z.string().trim().max(240).optional(),
  gsm: z.number().int().min(1).max(3000).nullable().optional(),
  fit: z.string().trim().max(400).optional(),
  model: z.string().trim().max(240).optional(),
  care: z.string().trim().max(1000).optional(),
  related: z.array(z.uuid()).max(6).optional(),
  completeLook: z.array(z.uuid()).max(6).optional(),
  sizeGuide: z.string().trim().max(1800).optional(),
});
const variantMoney = z.number().int().nonnegative().max(100_000_000).nullable();
const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: slugSchema,
  description: z.string().trim().max(3000).default(""),
  category: z.enum(["Men", "Women", "Unisex"]),
  priceMinor: z.number().int().nonnegative().max(100_000_000),
  currency: z.string().length(3).default("PKR"),
  imageUrl: z.string().url().max(1000).nullable().optional(),
  imageUrls: z.array(z.string().url().max(1000)).max(8).default([]),
  isActive: z.boolean().default(false),
  specifications: specificationsSchema.optional(),
});
const variantSchema = z.object({
  sku: z.string().trim().min(3).max(80),
  colour: z.string().trim().min(2).max(60),
  size: z.enum(["S", "M", "L", "XL"]),
  stockOnHand: z.number().int().min(0).max(1_000_000).default(0),
  priceMinor: variantMoney.optional(),
  costMinor: variantMoney.optional(),
  lowStockThreshold: z.number().int().min(0).max(100_000).default(3),
});
const variantEdit = variantSchema.pick({sku:true,colour:true,size:true,stockOnHand:true}).extend({
  id:z.uuid(), revision:z.string().regex(/^\d+$/), priceMinor:variantMoney, costMinor:variantMoney,
});
const photoAssignment = z.object({
  id:z.uuid(), expectedColour:z.string().nullable(), expectedVariant:z.uuid().nullable(),
  colour:z.string().trim().min(2).max(60).nullable(), variantId:z.uuid().nullable(),
});
const productEdit = productSchema.extend({
  variants:z.array(variantEdit).max(80).default([]),
  assignments:z.array(photoAssignment).max(80).default([]),
});
class EditConflict extends Error {}
const stockSchema = z.object({
  expectedStockOnHand:z.number().int().nonnegative().optional(),
  stockOnHand: z.number().int().min(0).max(1_000_000),
  reason: z.string().trim().min(5).max(500),
});
const idSchema = z.string().uuid();

async function managerOnly(request: Parameters<typeof requireAdmin>[0], reply: Parameters<typeof requireAdmin>[1]) {
  const admin = await requireAdmin(request, reply);
  if (!admin) return null;
  if (admin.role !== "owner" && admin.role !== "manager") {
    reply.code(403).send({ error: "INSUFFICIENT_PERMISSIONS", message: "Only owners and managers can manage catalogue and inventory." });
    return null;
  }
  return admin;
}

const catalogPhotos = `COALESCE((SELECT jsonb_agg(jsonb_build_object('id', f.id, 'alt_text', f.alt_text, 'colour', f.colour, 'variant_id', f.variant_id)
  ORDER BY f.display_position NULLS LAST,f.created_at,f.id) FROM catalog_photos f WHERE f.product_id=p.id), '[]'::jsonb) AS uploaded_photos`;

export async function catalogRoutes(app: FastifyInstance): Promise<void> {
  app.get("/catalog", async () => {
    const result = await db.query(
      `SELECT p.id, p.name, p.slug, p.description, p.specifications, p.category, p.price_minor,
              p.currency, p.image_url, p.image_urls, p.updated_at, ${catalogPhotos},
              COALESCE(jsonb_agg(jsonb_build_object(
                'id', v.id, 'sku', v.sku, 'colour', v.colour, 'size', v.size, 'price_minor', v.price_minor,
                'available', (v.is_active AND v.stock_on_hand > v.reserved_quantity)
              ) ORDER BY v.colour, v.size) FILTER (WHERE v.id IS NOT NULL), '[]'::jsonb) AS variants
         FROM catalog_products p
         LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_active = true
        WHERE p.is_active = true
        GROUP BY p.id
        ORDER BY p.category, p.name`,
    );
    return { products: result.rows };
  });

  app.get<{ Params: { slug: string } }>("/catalog/:slug", async (request, reply) => {
    const slug = slugSchema.safeParse(request.params.slug);
    if (!slug.success) return reply.code(400).send({ error: "INVALID_PRODUCT_SLUG" });
    const result = await db.query(
      `SELECT p.id, p.name, p.slug, p.description, p.specifications, p.category, p.price_minor,
              p.currency, p.image_url, p.image_urls, p.updated_at, ${catalogPhotos},
              COALESCE(jsonb_agg(jsonb_build_object(
                'id', v.id, 'sku', v.sku, 'colour', v.colour, 'size', v.size, 'price_minor', v.price_minor,
                'available', (v.is_active AND v.stock_on_hand > v.reserved_quantity)
              ) ORDER BY v.colour, v.size) FILTER (WHERE v.id IS NOT NULL), '[]'::jsonb) AS variants
         FROM catalog_products p
         LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_active = true
        WHERE p.slug = $1 AND p.is_active = true
        GROUP BY p.id LIMIT 1`,
      [slug.data],
    );
    if (!result.rowCount) return reply.code(404).send({ error: "PRODUCT_NOT_FOUND" });
    return { product: result.rows[0] };
  });
}

export async function inventoryRoutes(app: FastifyInstance): Promise<void> {
  app.get("/", async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const result = await db.query(
      `SELECT p.id AS product_id, p.name, p.slug, p.description, p.specifications, p.category, p.price_minor, p.currency, p.image_url, p.image_urls, p.is_active AS product_active,
              ${catalogPhotos}, v.id AS variant_id, v.xmin::text AS variant_revision, v.price_minor AS variant_price_minor, CASE WHEN $1 THEN v.cost_minor END AS cost_minor, v.sku, v.colour, v.size, v.stock_on_hand, v.reserved_quantity,
              (v.stock_on_hand - v.reserved_quantity) AS available_quantity,
              v.low_stock_threshold, v.is_active AS variant_active,
              (v.stock_on_hand - v.reserved_quantity) <= v.low_stock_threshold AS low_stock
         FROM catalog_products p LEFT JOIN product_variants v ON v.product_id = p.id
        ORDER BY p.created_at DESC, p.name, v.colour, v.size`, [["owner","manager"].includes(admin.role)],
    );
    return { inventory: result.rows };
  });

  app.post("/products", { bodyLimit: 8_600_000 }, async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const parsed = productSchema.extend({ variants: z.array(variantSchema).max(80).default([]), photos: z.array(catalogPhotoSchema.extend({size:z.enum(["S","M","L","XL"]).nullable().optional()})).max(6).default([]) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_PRODUCT", message: "Check the product details, SKUs and stock quantities." });
    const p = parsed.data;
    const colours = new Set(p.variants.map(variant => variant.colour));
    for (const photo of p.photos) {
      const invalidScope = photo.variantId || (photo.colour && !colours.has(photo.colour)) ||
        (photo.size && !p.variants.some(variant => variant.colour === photo.colour && variant.size === photo.size));
      if (invalidScope || !await matchesCatalogImage(Buffer.from(photo.data,"base64"),photo.mime)) {
        return reply.code(400).send({ message: "Choose a valid product image and a colour and size included in the variants." });
      }
    }
    try {
      const storedPhotos = await Promise.all(p.photos.map(async photo => {
        const stored = await saveCatalogOriginal(Buffer.from(photo.data, "base64"), photo.mime);
        return { ...photo, data: stored.bytes?.toString("base64") ?? null, key: stored.key };
      }));
      const result = await db.query(
        `WITH new_product AS (
          INSERT INTO catalog_products (name, slug, description, category, price_minor, currency, image_url, image_urls, is_active, specifications)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$12::jsonb)
          RETURNING id, name, slug, category, price_minor, currency, is_active
        ), new_variants AS (
          INSERT INTO product_variants (product_id, sku, colour, size, stock_on_hand, low_stock_threshold, price_minor, cost_minor)
          SELECT p.id, v.sku, v.colour, v.size, v."stockOnHand", v."lowStockThreshold", v."priceMinor", v."costMinor"
          FROM new_product p CROSS JOIN jsonb_to_recordset($10::jsonb)
            AS v(sku text, colour text, size text, "stockOnHand" integer, "lowStockThreshold" integer, "priceMinor" bigint, "costMinor" bigint)
          RETURNING id,colour,size
        )
        , new_photos AS (
          INSERT INTO catalog_photos (product_id, mime_type, photo_bytes, alt_text, colour, variant_id, original_key, created_at)
          SELECT p.id, photo.value->>'mime', decode(photo.value->>'data', 'base64'), photo.value->>'alt',
            photo.value->>'colour', v.id, photo.value->>'key', statement_timestamp() + photo.ordinality * interval '1 microsecond'
          FROM new_product p CROSS JOIN jsonb_array_elements($11::jsonb) WITH ORDINALITY AS photo(value, ordinality)
          LEFT JOIN new_variants v ON v.colour=photo.value->>'colour' AND v.size=photo.value->>'size'
          RETURNING id
        )
        SELECT p.*, (SELECT count(*)::int FROM new_variants) AS variant_count,
          (SELECT count(*)::int FROM new_photos) AS photo_count FROM new_product p`,
        [p.name,p.slug,p.description,p.category,p.priceMinor,p.currency.toUpperCase(),p.imageUrls[0] ?? p.imageUrl ?? null,p.imageUrls,p.isActive,JSON.stringify(p.variants),JSON.stringify(storedPhotos),JSON.stringify(p.specifications??{})],
      );
      return reply.code(201).send({ product: result.rows[0] });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        return reply.code(409).send({ error: "DUPLICATE_PRODUCT_OR_VARIANT", message: "The product slug, a SKU, or a colour and size pair is already in use." });
      }
      throw error;
    }
  });


  app.patch<{ Params: { productId: string } }>("/products/:productId", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const id = idSchema.safeParse(request.params.productId);
    const parsed = productEdit.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ error: "INVALID_PRODUCT", details: parsed.success ? undefined : parsed.error.flatten() });
    const p = parsed.data;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      for (const row of [...p.variants].sort((a,b)=>a.id.localeCompare(b.id))) {
        const changed = await client.query(
          `UPDATE product_variants SET sku=$3,colour=$4,size=$5,stock_on_hand=$6,price_minor=$7,cost_minor=$8,updated_at=now()
           WHERE id=$1 AND product_id=$2 AND xmin::text=$9 AND $6>=reserved_quantity
           AND (reserved_quantity=0 OR (colour=$4 AND size=$5)) RETURNING id`,
          [row.id,id.data,row.sku,row.colour,row.size,row.stockOnHand,row.priceMinor,row.costMinor,row.revision]);
        if (!changed.rowCount) throw new EditConflict(row.sku+" changed or has reserved units. Reopen the product to review current inventory.");
      }
      for (const photo of [...p.assignments].sort((a,b)=>a.id.localeCompare(b.id))) {
        const assigned = await client.query(
          `UPDATE catalog_photos SET variant_id=$3, colour=CASE WHEN $3::uuid IS NULL THEN $4
             ELSE (SELECT colour FROM product_variants WHERE id=$3) END
           WHERE id=$1 AND product_id=$2 AND colour IS NOT DISTINCT FROM $5
           AND variant_id IS NOT DISTINCT FROM $6::uuid
           AND ($3::uuid IS NULL OR EXISTS(SELECT 1 FROM product_variants WHERE id=$3 AND product_id=$2))
           AND ($3::uuid IS NOT NULL OR $4::text IS NULL OR EXISTS(SELECT 1 FROM product_variants WHERE product_id=$2 AND colour=$4))`,
          [photo.id,id.data,photo.variantId,photo.colour,photo.expectedColour,photo.expectedVariant]);
        if (!assigned.rowCount) throw new EditConflict("Check the photo assignment and reopen the product if another editor changed it.");
      }
      if (p.variants.length) {
        await client.query(`UPDATE catalog_photos f SET colour=v.colour FROM product_variants v
          WHERE f.product_id=$1 AND f.variant_id=v.id AND f.colour IS DISTINCT FROM v.colour`,[id.data]);
        const orphan=await client.query(`SELECT colour FROM catalog_photos f WHERE product_id=$1 AND colour IS NOT NULL
          AND NOT EXISTS(SELECT 1 FROM product_variants v WHERE v.product_id=$1 AND v.colour=f.colour) LIMIT 1`,[id.data]);
        if (orphan.rowCount) throw new EditConflict("Reassign photographs for "+orphan.rows[0].colour+" before removing its last variant.");
      }
      const result = await client.query(
        `UPDATE catalog_products
            SET name=$1, slug=$2, description=$3, category=$4, price_minor=$5,
                currency=$6, image_url=$7, image_urls=$8, is_active=$9, specifications=COALESCE($11::jsonb,specifications), updated_at=now()
          WHERE id=$10
          RETURNING id, name, slug, description, category, price_minor, currency, image_url, image_urls, is_active`,
        [p.name,p.slug,p.description,p.category,p.priceMinor,p.currency.toUpperCase(),p.imageUrls[0] ?? p.imageUrl ?? null,p.imageUrls,p.isActive,id.data,p.specifications?JSON.stringify(p.specifications):null],
      );
      if (!result.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error:"PRODUCT_NOT_FOUND" });
      }
      await client.query(`INSERT INTO admin_audit_logs(admin_user_id,action,entity_type,entity_id,reason,metadata)
        VALUES ($1,'catalog.product_edited','product',$2,'Product editor saved',$3)`,
        [admin.id,id.data,JSON.stringify({variantIds:p.variants.map(row=>row.id),photoIds:p.assignments.map(row=>row.id)})]);
      await client.query("COMMIT");
      return { product: result.rows[0] };
    } catch (error) {
      await client.query("ROLLBACK");
      if (error instanceof EditConflict) return reply.code(409).send({message:error.message});
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        return reply.code(409).send({ error: "PRODUCT_SLUG_EXISTS", message: "The slug, SKU or colour and size combination is already in use." });
      }
      throw error;
    } finally { client.release(); }
  });

  app.post<{ Params: { productId: string } }>("/products/:productId/variants", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const id = idSchema.safeParse(request.params.productId);
    const parsed = variantSchema.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ error: "INVALID_VARIANT", details: parsed.success ? undefined : parsed.error.flatten() });
    const v = parsed.data;
    try {
      const result = await db.query(
        `INSERT INTO product_variants (product_id, sku, colour, size, stock_on_hand, low_stock_threshold,price_minor,cost_minor)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, product_id, sku, colour, size, stock_on_hand, reserved_quantity, low_stock_threshold`,
        [id.data,v.sku,v.colour,v.size,v.stockOnHand,v.lowStockThreshold,v.priceMinor??null,v.costMinor??null],
      );
      return reply.code(201).send({ variant: result.rows[0] });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        return reply.code(409).send({ error: "VARIANT_ALREADY_EXISTS", message: "That SKU or colour and size combination already exists." });
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23503") {
        return reply.code(404).send({ error: "PRODUCT_NOT_FOUND" });
      }
      throw error;
    }
  });


  app.patch<{ Params: { variantId: string } }>("/variants/:variantId", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const id = idSchema.safeParse(request.params.variantId);
    const parsed = z.object({
      sku: z.string().trim().min(3).max(80),
      colour: z.string().trim().min(2).max(60),
      size: z.enum(["S", "M", "L", "XL"]),
      lowStockThreshold: z.number().int().min(0).max(100_000),
      isActive: z.boolean(),
      priceMinor: variantMoney.optional(),
      costMinor: variantMoney.optional(),
      stockOnHand: z.number().int().min(0).max(1_000_000).optional(),
      expectedStockOnHand: z.number().int().min(0).max(1_000_000).optional(),
    }).refine(value=>value.stockOnHand===undefined||value.expectedStockOnHand!==undefined).safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ error: "INVALID_VARIANT", details: parsed.success ? undefined : parsed.error.flatten() });
    const v = parsed.data;
    try {
      const result = await db.query(
        `UPDATE product_variants
            SET sku=$1, colour=$2, size=$3, low_stock_threshold=$4, is_active=$5,
                price_minor=CASE WHEN $7 THEN $8::bigint ELSE price_minor END,
                cost_minor=CASE WHEN $9 THEN $10::bigint ELSE cost_minor END,
                stock_on_hand=COALESCE($11::int,stock_on_hand), updated_at=now()
          WHERE id=$6 AND ($11::int IS NULL OR ($11::int>=reserved_quantity AND stock_on_hand=$12))
            AND (reserved_quantity=0 OR (colour=$2 AND size=$3))
          RETURNING id, product_id, sku, colour, size, stock_on_hand, reserved_quantity, low_stock_threshold, is_active`,
        [v.sku,v.colour,v.size,v.lowStockThreshold,v.isActive,id.data,v.priceMinor!==undefined,v.priceMinor??null,v.costMinor!==undefined,v.costMinor??null,v.stockOnHand??null,v.expectedStockOnHand??null],
      );
      if (!result.rowCount) {
        const exists = await db.query("SELECT 1 FROM product_variants WHERE id=$1", [id.data]);
        if (!exists.rowCount) return reply.code(404).send({ error: "VARIANT_NOT_FOUND" });
        return reply.code(409).send({ message: "Stock changed or units are reserved. Refresh inventory before saving. Colour and size cannot change while units are reserved." });
      }
      return { variant: result.rows[0] };
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        return reply.code(409).send({ error: "VARIANT_ALREADY_EXISTS", message: "That SKU or colour and size combination already exists for this product." });
      }
      throw error;
    }
  });

  app.patch("/variants/bulk-stock", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const parsed = z.object({
      reason: stockSchema.shape.reason,
      rows: z.array(z.object({
        id: idSchema,
        stockOnHand: stockSchema.shape.stockOnHand,
        expectedStockOnHand: stockSchema.shape.stockOnHand,
      })).min(1).max(80),
    }).refine(({ rows }) => new Set(rows.map(row => row.id)).size === rows.length).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Enter a reason and change stock for up to 80 variants." });
    const { rows, reason } = parsed.data;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('wa.stock_reason',$1,true)",[reason]);
      const locked = await client.query(
        "SELECT id, sku, stock_on_hand, reserved_quantity FROM product_variants WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
        [rows.map(row => row.id)],
      );
      const current = new Map(locked.rows.map(row => [row.id,row]));
      for (const row of rows) {
        const variant = current.get(row.id);
        if (!variant || variant.stock_on_hand !== row.expectedStockOnHand || row.stockOnHand < variant.reserved_quantity) {
          await client.query("ROLLBACK");
          return reply.code(409).send({ message: (variant?.sku ?? "A variant") + " changed or has reserved stock. Refresh inventory and check the counts." });
        }
        await client.query("UPDATE product_variants SET stock_on_hand=$2,updated_at=now() WHERE id=$1", [row.id,row.stockOnHand]);
        await client.query(
          "INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_id,reason,metadata) VALUES ($1,'inventory.stock_adjusted','product_variant',$2,$3,$4)",
          [admin.id,row.id,reason,JSON.stringify({previousStock:variant.stock_on_hand,newStock:row.stockOnHand})],
        );
      }
      await client.query("COMMIT");
      return { updated:rows.length };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  });

  app.patch<{ Params: { variantId: string } }>("/variants/:variantId/stock", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const id = idSchema.safeParse(request.params.variantId);
    const parsed = stockSchema.safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ error: "INVALID_STOCK_UPDATE" });
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ stock_on_hand: number; reserved_quantity: number }>(
        "SELECT stock_on_hand, reserved_quantity FROM product_variants WHERE id = $1 FOR UPDATE", [id.data],
      );
      if (!current.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: "VARIANT_NOT_FOUND" });
      }
      if(parsed.data.expectedStockOnHand!==undefined&&current.rows[0]!.stock_on_hand!==parsed.data.expectedStockOnHand){
        await client.query("ROLLBACK");
        return reply.code(409).send({message:"Stock changed since this view loaded. Refresh inventory and try again."});
      }
      await client.query("SELECT set_config('wa.stock_reason',$1,true)",[parsed.data.reason]);
      if (parsed.data.stockOnHand < current.rows[0]!.reserved_quantity) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ error: "STOCK_BELOW_RESERVED", message: "Available stock cannot be reduced below the quantity already reserved." });
      }
      await client.query("UPDATE product_variants SET stock_on_hand = $1, updated_at = now() WHERE id = $2", [parsed.data.stockOnHand,id.data]);
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, reason, metadata)
         VALUES ($1,'inventory.stock_adjusted','product_variant',$2,$3,$4::jsonb)`,
        [admin.id,id.data,parsed.data.reason,JSON.stringify({ previousStock: current.rows[0]!.stock_on_hand, newStock: parsed.data.stockOnHand })],
      );
      await client.query("COMMIT");
      return { status: "updated", variantId: id.data, stockOnHand: parsed.data.stockOnHand, reservedQuantity: current.rows[0]!.reserved_quantity };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      request.log.error({ err: error }, "Inventory stock update failed");
      return reply.code(500).send({ error: "STOCK_UPDATE_FAILED" });
    } finally {
      client.release();
    }
  });

  app.patch<{ Params: { productId: string } }>("/products/:productId/status", async (request, reply) => {
    const admin = await managerOnly(request, reply);
    if (!admin) return;
    const id = idSchema.safeParse(request.params.productId);
    const parsed = z.object({ isActive: z.boolean() }).safeParse(request.body);
    if (!id.success || !parsed.success) return reply.code(400).send({ error: "INVALID_PRODUCT_STATUS" });
    const result = await db.query(
      "UPDATE catalog_products SET is_active = $1, updated_at = now() WHERE id = $2 RETURNING id, is_active",
      [parsed.data.isActive,id.data],
    );
    if (!result.rowCount) return reply.code(404).send({ error: "PRODUCT_NOT_FOUND" });
    return { product: result.rows[0] };
  });
}
