CREATE TABLE replacement_expiry_policy (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  hours integer NOT NULL DEFAULT 168 CHECK (hours BETWEEN 1 AND 720)
);
INSERT INTO replacement_expiry_policy DEFAULT VALUES;

ALTER TABLE order_return_requests
  ADD COLUMN replacement_expires_at timestamptz,
  ADD COLUMN replacement_expired_at timestamptz;
CREATE INDEX order_return_requests_expiry
  ON order_return_requests (replacement_expires_at, id)
  WHERE status='approved' AND replacement_expires_at IS NOT NULL;
CREATE OR REPLACE FUNCTION notify_customer_return() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE message text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    message := CASE NEW.status
      WHEN 'approved' THEN 'Return request approved'
      WHEN 'declined' THEN CASE WHEN NEW.replacement_expired_at IS NOT NULL THEN 'Replacement reservation expired' ELSE 'Return request declined' END
      WHEN 'received' THEN 'Return parcel received'
      WHEN 'completed' THEN 'Return request completed'
      ELSE NULL END;
  ELSIF NEW.inspection_passed IS DISTINCT FROM OLD.inspection_passed THEN
    message := CASE WHEN NEW.inspection_passed THEN 'Return passed inspection' ELSE 'Return failed inspection' END;
  ELSIF NEW.refund_authorized_at IS DISTINCT FROM OLD.refund_authorized_at AND NEW.refund_authorized_at IS NOT NULL THEN
    message := 'Refund authorized';
  END IF;
  IF message IS NOT NULL THEN
    INSERT INTO customer_notifications (customer_id,category,summary)
    SELECT NEW.customer_id,'returns',message || ' · ' || order_number FROM orders WHERE id=NEW.order_id;
  END IF;
  RETURN NEW;
END;
$$;
