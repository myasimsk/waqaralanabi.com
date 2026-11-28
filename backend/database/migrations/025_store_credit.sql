ALTER TABLE circle_membership_settings
  ADD COLUMN refund_to_credit boolean NOT NULL DEFAULT false,
  ADD COLUMN exchange_to_credit boolean NOT NULL DEFAULT false;

ALTER TABLE orders ADD COLUMN store_credit_minor bigint NOT NULL DEFAULT 0 CHECK (store_credit_minor >= 0);
ALTER TABLE order_return_requests ADD COLUMN store_credit_issued_minor bigint NOT NULL DEFAULT 0
  CHECK (store_credit_issued_minor >= 0);

CREATE TABLE store_credit_wallets (
  customer_id uuid PRIMARY KEY REFERENCES customers(id),
  balance_minor bigint NOT NULL DEFAULT 0 CHECK (balance_minor >= 0)
);

CREATE TABLE store_credit_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES store_credit_wallets(customer_id),
  kind text NOT NULL CHECK (kind IN ('issued','adjusted','redeemed','reversed')),
  source text NOT NULL CHECK (source IN ('promotion','refund','exchange','checkout')),
  delta_minor bigint NOT NULL CHECK (delta_minor <> 0),
  reason text NOT NULL,
  order_id uuid REFERENCES orders(id),
  return_id uuid REFERENCES order_return_requests(id),
  admin_id uuid REFERENCES admin_users(id),
  operation_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (order_id, kind),
  UNIQUE (return_id, kind),
  CHECK ((kind IN ('issued','reversed') AND delta_minor > 0)
      OR (kind = 'redeemed' AND delta_minor < 0) OR kind = 'adjusted')
);
CREATE INDEX store_credit_entries_customer_history
  ON store_credit_entries(customer_id, created_at DESC, id DESC);

ALTER TABLE order_return_items ADD COLUMN wallet_restore_minor bigint NOT NULL DEFAULT 0 CHECK (wallet_restore_minor >= 0);
