import { db } from "../db/pool.js";
import { readCatalogOriginal } from "../media/catalog-originals.js";

interface OriginalReference {
  original_key: string;
  gallery_count: number;
}

try {
  const { rows } = await db.query<OriginalReference>(
    `SELECT original_key, count(*)::int AS gallery_count
       FROM catalog_photos
      WHERE original_key IS NOT NULL
      GROUP BY original_key
      ORDER BY original_key`,
  );
  // An unconfigured or empty restored database must not pass this check.
  if (!rows.length) {
    console.error("No object-backed catalogue originals to verify.");
    process.exitCode = 1;
  }
  let verified = 0;
  let galleryCount = 0;
  for (const row of rows) {
    try {
      await readCatalogOriginal(null, row.original_key);
      verified++;
      galleryCount += row.gallery_count;
    } catch {
      console.error("Missing or invalid catalogue original:", row.original_key);
      process.exitCode = 1;
    }
  }
  console.log(`Verified ${verified} of ${rows.length} original objects across ${galleryCount} gallery entries.`);
} catch {
  console.error("Could not inspect catalogue original references in the selected database.");
  process.exitCode = 1;
} finally {
  await db.end();
}
