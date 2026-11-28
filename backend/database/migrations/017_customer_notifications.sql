CREATE TABLE customer_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('orders','returns','support')),
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz
);
CREATE INDEX customer_notifications_recent_idx ON customer_notifications (customer_id, created_at DESC);
CREATE INDEX customer_notifications_unread_idx ON customer_notifications (customer_id) WHERE read_at IS NULL;

CREATE FUNCTION notify_customer_order() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE message text;
BEGIN
  IF NEW.customer_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    message := 'Order placed';
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    message := CASE NEW.status
      WHEN 'confirmed' THEN 'Order confirmed'
      WHEN 'processing' THEN 'Order is being prepared'
      WHEN 'shipped' THEN 'Order shipped'
      WHEN 'delivered' THEN 'Order delivered'
      WHEN 'cancelled' THEN 'Order cancelled'
      ELSE NULL END;
  ELSIF NEW.payment_status IS DISTINCT FROM OLD.payment_status AND NEW.payment_status = 'paid' THEN
    message := 'Order payment recorded';
  END IF;
  IF message IS NOT NULL THEN
    INSERT INTO customer_notifications (customer_id,category,summary)
    VALUES (NEW.customer_id,'orders',message || ' · ' || NEW.order_number);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_customer_order_event
AFTER INSERT OR UPDATE OF status,payment_status ON orders
FOR EACH ROW EXECUTE FUNCTION notify_customer_order();

CREATE FUNCTION notify_customer_return() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE message text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    message := CASE NEW.status
      WHEN 'approved' THEN 'Return request approved'
      WHEN 'declined' THEN 'Return request declined'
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

CREATE TRIGGER notify_customer_return_event
AFTER UPDATE OF status,inspection_passed,refund_authorized_at ON order_return_requests
FOR EACH ROW EXECUTE FUNCTION notify_customer_return();

CREATE FUNCTION notify_customer_support_reply() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO customer_notifications (customer_id,category,summary)
  SELECT customer_id,'support','Staff replied to your support ticket'
  FROM support_tickets WHERE id=NEW.ticket_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_customer_support_event AFTER INSERT ON support_messages
FOR EACH ROW WHEN (NEW.author='staff') EXECUTE FUNCTION notify_customer_support_reply();
