ALTER TABLE order_return_requests
  ADD COLUMN received_at timestamptz,
  ADD COLUMN inspected_at timestamptz,
  ADD COLUMN inspection_passed boolean,
  ADD COLUMN refund_authorized_at timestamptz,
  ADD COLUMN refund_authorized_by uuid REFERENCES admin_users(id),
  ADD COLUMN completed_at timestamptz,
  ADD CONSTRAINT return_inspection_result_required
    CHECK ((inspected_at IS NULL) = (inspection_passed IS NULL)),
  ADD CONSTRAINT return_refund_needs_passed_inspection
    CHECK (refund_authorized_at IS NULL OR inspection_passed IS TRUE);
