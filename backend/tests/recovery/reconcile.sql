SELECT o.order_number, o.shipping_address_snapshot, i.product_name_snapshot, i.sku_snapshot,
       i.color_snapshot, i.size_snapshot, i.quantity, i.unit_price_minor, i.line_total_minor,
       o.total_minor, p.status, p.amount_minor, v.stock_on_hand, v.reserved_quantity,
       v.stock_on_hand-v.reserved_quantity AS available, f.mime_type, encode(f.photo_bytes,'hex'), e.hours
FROM orders o
JOIN payments p ON p.order_id=o.id
JOIN order_items i ON i.order_id=o.id
JOIN product_variants v ON v.id=i.variant_id
JOIN catalog_photos f ON f.product_id=v.product_id
CROSS JOIN replacement_expiry_policy e
WHERE o.order_number='WAT-RECOVERY-QA' AND NOT e.enabled
  AND v.reserved_quantity=i.quantity AND i.line_total_minor=o.total_minor AND p.amount_minor=o.total_minor;
