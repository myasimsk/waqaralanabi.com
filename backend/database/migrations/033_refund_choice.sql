ALTER TABLE order_return_requests ADD COLUMN IF NOT EXISTS refund_method text
  CHECK (refund_method IN ('money', 'circle_credit') AND kind = 'refund');
