-- Stock on hand remains sellable physical stock. Damage is held separately.
ALTER TABLE product_variants
  ADD COLUMN damaged_units integer NOT NULL DEFAULT 0 CHECK (damaged_units>=0),
  ADD COLUMN storage_bin text NOT NULL DEFAULT '';
ALTER TABLE order_return_items ADD COLUMN damaged_units integer NOT NULL DEFAULT 0
  CHECK (damaged_units BETWEEN 0 AND quantity);
ALTER TABLE orders ADD COLUMN warehouse_stage text
  CHECK (warehouse_stage IN ('picked','packed','failed_attempt','returning','returned','review'));

CREATE TABLE warehouse_suppliers (
  id uuid PRIMARY KEY, name text NOT NULL, kind text NOT NULL CHECK(kind IN ('supplier','manufacturer')),
  contact text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX warehouse_supplier_name ON warehouse_suppliers(lower(name));
CREATE TABLE purchase_orders (
  id uuid PRIMARY KEY, supplier_id uuid NOT NULL REFERENCES warehouse_suppliers,
  reference text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz, close_reason text
);
CREATE TABLE purchase_lines (
  purchase_id uuid NOT NULL REFERENCES purchase_orders, variant_id uuid NOT NULL REFERENCES product_variants,
  quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
  received integer NOT NULL DEFAULT 0 CHECK(received BETWEEN 0 AND quantity),
  damaged integer NOT NULL DEFAULT 0 CHECK(damaged BETWEEN 0 AND received),
  unit_cost_minor bigint NOT NULL CHECK(unit_cost_minor BETWEEN 0 AND 100000000),
  PRIMARY KEY(purchase_id,variant_id)
);
CREATE TABLE goods_receipts (
  id uuid PRIMARY KEY, purchase_id uuid NOT NULL, variant_id uuid NOT NULL,
  reference text NOT NULL, received integer NOT NULL CHECK(received>0),
  damaged integer NOT NULL CHECK(damaged BETWEEN 0 AND received), inspection text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(purchase_id,variant_id) REFERENCES purchase_lines,
  UNIQUE(purchase_id,variant_id,reference)
);

-- Also capture existing checkout, transfer approval, expiry, exchange and manual paths.
CREATE TABLE stock_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, variant_id uuid NOT NULL, sku text NOT NULL,
  on_hand_delta integer NOT NULL, reserved_delta integer NOT NULL, damaged_delta integer NOT NULL,
  on_hand integer NOT NULL, reserved integer NOT NULL, damaged integer NOT NULL, reason text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX movement_variant ON stock_movements(variant_id,id DESC);
CREATE FUNCTION record_stock_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  hand integer := NEW.stock_on_hand - COALESCE(OLD.stock_on_hand,0);
  held integer := NEW.reserved_quantity - COALESCE(OLD.reserved_quantity,0);
  loss integer := NEW.damaged_units - COALESCE(OLD.damaged_units,0);
BEGIN
  IF hand<>0 OR held<>0 OR loss<>0 THEN
    INSERT INTO stock_movements(variant_id,sku,on_hand_delta,reserved_delta,damaged_delta,on_hand,reserved,damaged,reason)
    VALUES(NEW.id, NEW.sku, hand, held, loss, NEW.stock_on_hand, NEW.reserved_quantity, NEW.damaged_units,
      COALESCE(nullif(current_setting('wa.stock_reason',true),''),
        CASE WHEN TG_OP='INSERT' THEN 'Opening stock' WHEN held>0 THEN 'Reserved'
          WHEN held<0 AND hand<0 THEN 'Reservation committed' WHEN held<0 THEN 'Reservation released'
          ELSE 'Catalogue quantity edit' END));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER track_inventory AFTER INSERT OR UPDATE OF stock_on_hand,reserved_quantity,damaged_units
  ON product_variants FOR EACH ROW EXECUTE FUNCTION record_stock_movement();
