import { createHash } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const { CATALOG_S3_ENDPOINT, CATALOG_S3_BUCKET, CATALOG_S3_ACCESS_KEY_ID, CATALOG_S3_SECRET_ACCESS_KEY } = process.env;
const settings = [CATALOG_S3_ENDPOINT, CATALOG_S3_BUCKET, CATALOG_S3_ACCESS_KEY_ID, CATALOG_S3_SECRET_ACCESS_KEY];
if (settings.some(Boolean) && (!settings.every(Boolean) || new URL(CATALOG_S3_ENDPOINT!).protocol !== "https:")) {
  throw new Error("Configure all four catalogue object storage settings with an HTTPS endpoint.");
}
const storage = CATALOG_S3_BUCKET ? new S3Client({
  endpoint: CATALOG_S3_ENDPOINT,
  region: "auto",
  forcePathStyle: true,
  credentials: { accessKeyId: CATALOG_S3_ACCESS_KEY_ID!, secretAccessKey: CATALOG_S3_SECRET_ACCESS_KEY! },
}) : null;

export async function saveCatalogOriginal(bytes: Buffer, mime: string) {
  if (!storage) return { bytes, key: null };
  const key = "catalog/originals/" + digest(bytes);
  await storage.send(new PutObjectCommand({
    Bucket: CATALOG_S3_BUCKET, Key: key, Body: bytes, ContentType: mime,
  }), { abortSignal: AbortSignal.timeout(12_000) });
  return { bytes: null, key };
}

export async function readCatalogOriginal(bytes: Buffer | null, key: string | null) {
  if (bytes) return bytes;
  if (!storage || !key) throw new Error("Catalogue original storage is unavailable.");
  const result = await storage.send(new GetObjectCommand({ Bucket: CATALOG_S3_BUCKET, Key: key }),
    { abortSignal: AbortSignal.timeout(12_000) });
  if (!result.Body || !result.ContentLength || result.ContentLength > 1_048_576) {
    if (result.Body && "destroy" in result.Body) result.Body.destroy();
    throw new Error("Catalogue original has an invalid length.");
  }
  const original = Buffer.from(await result.Body.transformToByteArray());
  if (key !== "catalog/originals/" + digest(original)) throw new Error("Catalogue original failed integrity verification.");
  return original;
}
