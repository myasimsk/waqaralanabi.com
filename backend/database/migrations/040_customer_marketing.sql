-- No delivery queue or transport. Preferences control aggregate previews only.
ALTER TABLE newsletter_subscribers
  ADD COLUMN wishlist boolean NOT NULL DEFAULT false,
  ADD COLUMN restock boolean NOT NULL DEFAULT false,
  ADD COLUMN checkout boolean NOT NULL DEFAULT false,
  ADD COLUMN followup boolean NOT NULL DEFAULT false,
  ADD COLUMN revision integer NOT NULL DEFAULT 1,
  ADD COLUMN unsubscribe_hash text;
CREATE TABLE preview_checkout_interest (
  customer_id uuid PRIMARY KEY REFERENCES customers ON DELETE CASCADE,
  opened_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE preview_preference_history (
  subscriber_id uuid NOT NULL REFERENCES newsletter_subscribers ON DELETE CASCADE,
  revision integer NOT NULL, changed_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL,
  source text NOT NULL, topics text[] NOT NULL, PRIMARY KEY(subscriber_id,revision)
);
CREATE FUNCTION record_preview_preference() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO preview_preference_history(subscriber_id,revision,status,source,topics)
    VALUES(NEW.id,NEW.revision,NEW.status,NEW.source,array_remove(ARRAY[
      CASE WHEN NEW.wishlist THEN 'wishlist' END,CASE WHEN NEW.restock THEN 'restock' END,
      CASE WHEN NEW.checkout THEN 'checkout' END,CASE WHEN NEW.followup THEN 'followup' END],NULL));
  IF NOT NEW.checkout OR NEW.status<>'active' THEN
    DELETE FROM preview_checkout_interest WHERE customer_id IN
      (SELECT id FROM customers WHERE email_normalized=NEW.email_normalized);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER log_preview_consent AFTER INSERT OR UPDATE OF revision ON newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION record_preview_preference();

ALTER TABLE preview_discounts ADD COLUMN audience text NOT NULL DEFAULT 'all'
  CHECK(audience IN ('all','member','first','returning')),
  ADD COLUMN per_customer integer CHECK(per_customer>0);
CREATE INDEX preview_code_customer ON orders(discount_code,customer_id) WHERE discount_code IS NOT NULL;
CREATE TABLE preview_campaigns (
  id uuid PRIMARY KEY, title text NOT NULL, banner text NOT NULL,
  collection text NOT NULL CHECK(collection IN ('All','Men','Women','Unisex')),
  product_id uuid REFERENCES catalog_products, code text REFERENCES preview_discounts,
  starts date NOT NULL, ends date NOT NULL CHECK(ends>=starts),
  enabled boolean NOT NULL, revision integer NOT NULL DEFAULT 1,
  EXCLUDE USING gist (daterange(starts,ends,'[]') WITH &&) WHERE (enabled)
);
ALTER TABLE orders ADD COLUMN campaign_id uuid REFERENCES preview_campaigns;
ALTER TABLE order_items ADD COLUMN category_snapshot text;

-- Only original purchases count towards frequency. Credit tender does not reduce selling price.
CREATE VIEW preview_purchases AS
SELECT o.id,o.customer_id,o.discount_code,o.campaign_id,o.discount_minor,o.delivered_at,
  (o.delivered_at AT TIME ZONE 'Asia/Karachi')::date AS day,
  o.subtotal_minor-o.discount_minor AS merchandise,
  COALESCE((SELECT sum(l.credit_minor+l.wallet_restore_minor)
    FROM order_return_requests r JOIN order_return_items l ON l.request_id=r.id
    WHERE r.order_id=o.id AND r.status='completed' AND r.kind='refund'),0) AS refunded
FROM orders o WHERE o.order_number LIKE 'WAT-%' AND o.currency='PKR'
  AND o.delivered_at IS NOT NULL AND o.payment_status IN ('paid','refunded','partially_refunded')
  AND NOT EXISTS (SELECT FROM order_return_requests r WHERE r.replacement_order_id=o.id);
CREATE VIEW preview_customer_metrics AS
SELECT c.id,count(p.id)::int AS frequency,coalesce(sum(p.merchandise-p.refunded),0) AS lifetime,
  min(p.day) AS first_day,max(p.day) AS last_day,
  CASE WHEN count(p.id)=0 THEN 'prospect'
       WHEN max(p.day)<=(now() AT TIME ZONE 'Asia/Karachi')::date-90 THEN 'inactive'
       WHEN count(p.id)=1 THEN 'new' ELSE 'returning' END AS segment
FROM customers c LEFT JOIN preview_purchases p ON p.customer_id=c.id GROUP BY c.id;
