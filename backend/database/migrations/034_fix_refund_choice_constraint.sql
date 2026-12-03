ALTER TABLE order_return_requests
  DROP CONSTRAINT IF EXISTS order_return_requests_check;

ALTER TABLE order_return_requests
  ADD CONSTRAINT order_return_requests_refund_method_check
  CHECK (refund_method IS NULL OR (kind = 'refund' AND refund_method IN ('money', 'circle_credit')));
