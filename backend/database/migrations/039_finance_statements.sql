-- Preview bookkeeping only. Nothing here initiates or schedules a payment.
ALTER TABLE preview_expenses DROP CONSTRAINT preview_expenses_category_check;
ALTER TABLE preview_expenses ADD CONSTRAINT preview_expenses_category_check
  CHECK(category IN ('shipping','marketing','supplies','operations','other','packaging','salaries'));
CREATE TABLE preview_supplier_entries (
  id uuid PRIMARY KEY,
  purchase_id uuid NOT NULL REFERENCES purchase_orders,
  supplier_id uuid NOT NULL REFERENCES warehouse_suppliers,
  kind text NOT NULL CHECK(kind IN ('invoice','payment')),
  reference text NOT NULL,
  amount_minor bigint NOT NULL CHECK(amount_minor BETWEEN 1 AND 10000000000),
  recorded_by uuid NOT NULL REFERENCES admin_users,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  voided_at timestamptz,
  void_reason text,
  UNIQUE(supplier_id,kind,reference)
);
CREATE INDEX preview_supplier_purchase ON preview_supplier_entries(purchase_id);

-- Separate events avoid multiplying payments by line counts. Dates are Pakistan business dates.
CREATE VIEW preview_finance_events AS
WITH sales AS (SELECT * FROM orders WHERE order_number LIKE 'WAT-%' AND currency='PKR'),
receipts AS (SELECT p.order_id,p.paid_at,p.amount_minor FROM payments p JOIN sales o ON o.id=p.order_id
  WHERE p.currency='PKR' AND p.status='paid'),
settled AS (SELECT r.* FROM order_return_requests r JOIN sales o ON o.id=r.order_id WHERE r.status='completed')
SELECT (o.delivered_at AT TIME ZONE 'Asia/Karachi')::date AS day, v.metric, v.amount
FROM sales o CROSS JOIN LATERAL (VALUES
  ('merchandise',o.subtotal_minor), ('shipping',o.shipping_minor),
  ('discounts',CASE WHEN EXISTS(SELECT 1 FROM order_return_requests r WHERE r.replacement_order_id=o.id)
    THEN 0 ELSE o.discount_minor END)) v(metric,amount) WHERE o.delivered_at IS NOT NULL
UNION ALL
SELECT (o.delivered_at AT TIME ZONE 'Asia/Karachi')::date,v.metric,v.amount
FROM sales o JOIN order_items i ON i.order_id=o.id CROSS JOIN LATERAL (VALUES
  ('delivered_cost',COALESCE(i.unit_cost_minor,0)*i.quantity),
  ('missing_delivered',CASE WHEN i.unit_cost_minor IS NULL THEN i.quantity ELSE 0 END)) v(metric,amount)
WHERE o.delivered_at IS NOT NULL
UNION ALL
SELECT (r.completed_at AT TIME ZONE 'Asia/Karachi')::date,'returned',l.credit_minor+l.wallet_restore_minor
FROM settled r JOIN order_return_items l ON l.request_id=r.id
UNION ALL
SELECT (a.created_at AT TIME ZONE 'Asia/Karachi')::date,v.metric,v.amount
FROM order_return_items l JOIN order_items i ON i.id=l.order_item_id JOIN sales o ON o.id=i.order_id
JOIN LATERAL (SELECT min(created_at) AS created_at FROM admin_audit_logs
  WHERE entity_id=l.request_id AND action='return.inspect_pass' AND metadata->>'restocked'='true') a ON a.created_at IS NOT NULL
CROSS JOIN LATERAL (VALUES
  ('recovered_cost',COALESCE(i.unit_cost_minor,0)*(l.quantity-l.damaged_units)),
  ('missing_recovered',CASE WHEN i.unit_cost_minor IS NULL THEN l.quantity-l.damaged_units ELSE 0 END)) v(metric,amount)
UNION ALL
SELECT (paid_at AT TIME ZONE 'Asia/Karachi')::date,'paid',amount_minor FROM receipts
UNION ALL
SELECT (p.paid_at AT TIME ZONE 'Asia/Karachi')::date,v.metric,v.amount
FROM (SELECT order_id,min(paid_at) AS paid_at FROM receipts GROUP BY order_id) p
JOIN order_items i ON i.order_id=p.order_id CROSS JOIN LATERAL (VALUES
  ('known_item_cost',COALESCE(i.unit_cost_minor,0)*i.quantity),
  ('units_without_cost',CASE WHEN i.unit_cost_minor IS NULL THEN i.quantity ELSE 0 END)) v(metric,amount)
UNION ALL
SELECT (COALESCE(completed_at,updated_at) AT TIME ZONE 'Asia/Karachi')::date,'refunded',refund_minor FROM settled
UNION ALL
SELECT (completed_at AT TIME ZONE 'Asia/Karachi')::date,'return_credit',store_credit_issued_minor FROM settled
UNION ALL
SELECT (created_at AT TIME ZONE 'Asia/Karachi')::date,'refund_rewards',delta_minor FROM store_credit_entries
WHERE return_id IS NOT NULL AND kind='issued' AND source='promotion'
UNION ALL
SELECT expense_date,'expense_'||category,amount_minor FROM preview_expenses WHERE voided_at IS NULL
UNION ALL
SELECT (recorded_at AT TIME ZONE 'Asia/Karachi')::date,'supplier_'||kind,amount_minor FROM preview_supplier_entries WHERE voided_at IS NULL
UNION ALL
SELECT (g.received_at AT TIME ZONE 'Asia/Karachi')::date,'goods_received',g.received*l.unit_cost_minor
FROM goods_receipts g JOIN purchase_lines l USING(purchase_id,variant_id);

CREATE VIEW preview_supplier_balances AS
SELECT po.id,po.reference,s.name,po.supplier_id,stock.received,stock.damaged,stock.committed,
       entries.invoiced,entries.paid,entries.invoiced-entries.paid AS balance
FROM purchase_orders po JOIN warehouse_suppliers s ON po.supplier_id=s.id
JOIN LATERAL (SELECT sum(received*unit_cost_minor) AS received,sum(damaged*unit_cost_minor) AS damaged,
  CASE WHEN po.closed_at IS NULL THEN sum((quantity-received)*unit_cost_minor) ELSE 0 END AS committed
  FROM purchase_lines WHERE purchase_id=po.id) stock ON true
JOIN LATERAL (SELECT COALESCE(sum(amount_minor) FILTER(WHERE kind='invoice'),0) AS invoiced,
  COALESCE(sum(amount_minor) FILTER(WHERE kind='payment'),0) AS paid
  FROM preview_supplier_entries WHERE purchase_id=po.id AND voided_at IS NULL) entries ON true;
