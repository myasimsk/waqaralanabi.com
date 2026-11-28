ALTER TABLE catalog_products ADD COLUMN specifications jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE product_variants
  ADD COLUMN price_minor bigint CHECK (price_minor BETWEEN 0 AND 100000000),
  ADD COLUMN cost_minor bigint CHECK (cost_minor BETWEEN 0 AND 100000000);
