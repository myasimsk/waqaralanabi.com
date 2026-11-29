CREATE TABLE preview_delivery_zones (
  region text PRIMARY KEY, revision integer NOT NULL DEFAULT 1,
  fee integer NOT NULL CHECK(fee>=0), free_from integer CHECK(free_from>=0),
  eta text NOT NULL DEFAULT '', enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE preview_discounts (
  code text PRIMARY KEY, revision integer NOT NULL DEFAULT 1,
  kind text NOT NULL CHECK(kind IN ('fixed','percent')), amount integer NOT NULL CHECK(amount>0),
  minimum integer NOT NULL CHECK(minimum>=0), starts date NOT NULL, ends date NOT NULL CHECK(ends>=starts),
  max_uses integer NOT NULL CHECK(max_uses>0), uses integer NOT NULL DEFAULT 0 CHECK(uses>=0),
  collection text, product_ids uuid[] NOT NULL DEFAULT '{}', enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE orders ADD COLUMN discount_code text REFERENCES preview_discounts(code),
 ADD COLUMN delivery_estimate text NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN promotion_minor bigint CHECK(promotion_minor BETWEEN 0 AND line_total_minor);

UPDATE storefront_content SET policy_drafts=jsonb_build_object(
  'privacy','Draft for owner review. Waqar Al Anabi uses account, contact and delivery details to manage purchases, arrange delivery and respond to requests. Payment evidence and return photographs are reviewed by authorised staff. Customers can update their profile and addresses in WA Circle or open a Client Services ticket about their information. Before publication, confirm the business contact, service providers, retention periods and privacy request procedure.',
  'terms','Draft for owner review. Customers select a colour and size and review the price, delivery charge and order total before placing an order. Order and payment updates appear in WA Circle. Eligible return and exchange requests can be submitted within seven days of delivery for unused, unwashed items with all original tags. Preview orders are simulated. Before publication, confirm the trading entity, contact address, payment methods, cancellations and final terms.'
) WHERE id AND policy_drafts='{}'::jsonb;
