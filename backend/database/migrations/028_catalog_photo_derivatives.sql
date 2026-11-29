ALTER TABLE catalog_photos ADD COLUMN thumbnail_webp bytea, ADD COLUMN card_webp bytea;
CREATE FUNCTION invalidate_catalog_photo_derivatives() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.thumbnail_webp := NULL;
  NEW.card_webp := NULL;
  RETURN NEW;
END;
$$;
CREATE TRIGGER catalog_photo_replaced BEFORE UPDATE OF photo_bytes ON catalog_photos
FOR EACH ROW EXECUTE FUNCTION invalidate_catalog_photo_derivatives();
