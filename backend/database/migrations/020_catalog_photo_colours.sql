ALTER TABLE catalog_photos ADD COLUMN colour text
  CHECK (colour IS NULL OR char_length(colour) BETWEEN 1 AND 80);
