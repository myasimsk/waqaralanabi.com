ALTER TABLE orders
  ADD COLUMN courier_name text,
  ADD COLUMN tracking_number text,
  ADD COLUMN shipped_at timestamptz,
  ADD CONSTRAINT order_tracking_pair CHECK ((courier_name IS NULL) = (tracking_number IS NULL));

UPDATE orders o SET shipped_at = dispatch.shipped_at
FROM (
  SELECT entity_id, min(created_at) AS shipped_at
  FROM admin_audit_logs
  WHERE action='order.status_shipped' AND entity_type='order'
  GROUP BY entity_id
) dispatch
WHERE o.id=dispatch.entity_id AND o.status IN ('shipped','delivered');
