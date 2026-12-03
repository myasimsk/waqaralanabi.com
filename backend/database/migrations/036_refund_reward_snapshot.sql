ALTER TABLE order_return_requests
  ADD COLUMN refund_reward_basis_points integer NOT NULL DEFAULT 0
  CHECK (refund_reward_basis_points BETWEEN 0 AND 10000);
