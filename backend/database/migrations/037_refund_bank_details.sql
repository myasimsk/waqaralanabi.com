CREATE TABLE refund_bank_details (
  request_id uuid PRIMARY KEY REFERENCES order_return_requests(id) ON DELETE CASCADE,
  ciphertext bytea NOT NULL,
  suffix varchar(4) NOT NULL,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);
CREATE INDEX refund_bank_expiry ON refund_bank_details(expires_at);
CREATE TABLE refund_bank_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id uuid NOT NULL,
  actor_id uuid,
  event text NOT NULL CHECK (event IN ('submitted','updated','viewed','withdrawn','settled','expired')),
  created_at timestamptz NOT NULL DEFAULT now()
);
