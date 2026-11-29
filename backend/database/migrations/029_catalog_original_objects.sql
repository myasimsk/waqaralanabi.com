ALTER TABLE catalog_photos
  ALTER COLUMN photo_bytes DROP NOT NULL,
  ADD COLUMN original_key text,
  ADD CONSTRAINT catalog_original_location CHECK (
    (photo_bytes IS NOT NULL AND original_key IS NULL)
    OR (photo_bytes IS NULL AND original_key IS NOT NULL AND original_key ~ '^catalog/originals/[0-9a-f]{64}$')
  );

DROP TRIGGER catalog_photo_replaced ON catalog_photos;
CREATE TRIGGER catalog_photo_replaced BEFORE UPDATE OF photo_bytes, original_key ON catalog_photos
FOR EACH ROW EXECUTE FUNCTION invalidate_catalog_photo_derivatives();
