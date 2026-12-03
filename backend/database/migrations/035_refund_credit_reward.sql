ALTER TABLE circle_membership_settings
  ADD COLUMN refund_reward_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN refund_reward_basis_points integer NOT NULL DEFAULT 500
    CHECK (refund_reward_basis_points BETWEEN 0 AND 10000);

ALTER TABLE store_credit_entries DROP CONSTRAINT store_credit_entries_return_id_kind_key;

CREATE UNIQUE INDEX store_credit_return_settlement_once
  ON store_credit_entries (return_id, kind)
  WHERE source <> 'promotion';

CREATE UNIQUE INDEX store_credit_return_promotion_once
  ON store_credit_entries (return_id, kind)
  WHERE source = 'promotion';
