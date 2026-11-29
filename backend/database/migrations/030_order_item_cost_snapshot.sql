ALTER TABLE order_items ADD COLUMN unit_cost_minor bigint CHECK (unit_cost_minor >= 0);
