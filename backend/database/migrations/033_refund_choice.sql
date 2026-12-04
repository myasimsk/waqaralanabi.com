-- Migration 034 validates the refund choice while allowing legacy exchanges.
ALTER TABLE order_return_requests ADD COLUMN IF NOT EXISTS refund_method text;
