CREATE TABLE catalog_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES catalog_products(id) ON DELETE CASCADE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
  photo_bytes bytea NOT NULL CHECK (octet_length(photo_bytes) BETWEEN 16 AND 1048576),
  alt_text text NOT NULL CHECK (char_length(alt_text) BETWEEN 2 AND 160),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX catalog_photos_product_idx ON catalog_photos (product_id,created_at,id);
