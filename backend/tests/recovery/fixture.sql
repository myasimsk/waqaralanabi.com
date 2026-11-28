BEGIN;
INSERT INTO catalog_products (name,slug,category,price_minor)
VALUES ('Recovery fixture','qa-recovery-fixture','Unisex',650000) RETURNING id AS product_id \gset
INSERT INTO product_variants (product_id,sku,colour,size,stock_on_hand,reserved_quantity)
VALUES (:'product_id','QA-RECOVERY-M','Burgundy','M',7,2) RETURNING id AS variant_id \gset
INSERT INTO orders (order_number,guest_email,currency,subtotal_minor,total_minor,payment_method,shipping_address_snapshot)
VALUES ('WAT-RECOVERY-QA','recovery@example.test','PKR',1300000,1300000,'cod','{"city":"Test City"}')
RETURNING id AS order_id \gset
INSERT INTO order_items (order_id,product_id,variant_id,product_name_snapshot,sku_snapshot,size_snapshot,color_snapshot,quantity,unit_price_minor,line_total_minor)
VALUES (:'order_id',:'product_id',:'variant_id','Original product name','QA-RECOVERY-M','M','Burgundy',2,650000,1300000);
INSERT INTO payments (order_id,provider,amount_minor,currency,status)
VALUES (:'order_id','cod',1300000,'PKR','pending');
INSERT INTO catalog_photos (product_id,mime_type,photo_bytes,alt_text)
VALUES (:'product_id','image/png',decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lLsAAAAASUVORK5CYII=','base64'),'Synthetic restore fixture');
COMMIT;
