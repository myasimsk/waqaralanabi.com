CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 5 AND 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  customer_read_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE support_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author text NOT NULL CHECK (author IN ('customer', 'staff')),
  admin_user_id uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX support_tickets_customer_updated_idx
  ON support_tickets (customer_id, updated_at DESC);
CREATE INDEX support_tickets_updated_idx ON support_tickets (updated_at DESC);
CREATE INDEX support_messages_ticket_idx ON support_messages (ticket_id, id);
