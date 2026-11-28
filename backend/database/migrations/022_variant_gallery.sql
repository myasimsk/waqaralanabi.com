ALTER TABLE catalog_photos
  ADD COLUMN variant_id uuid REFERENCES product_variants(id) ON DELETE CASCADE,
  ADD COLUMN display_position integer;
