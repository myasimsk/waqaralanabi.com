ALTER TABLE circle_membership_settings
  ADD COLUMN earn_spend_minor integer CHECK (earn_spend_minor > 0),
  ADD COLUMN redeem_value_minor integer CHECK (redeem_value_minor > 0),
  ADD COLUMN earning_enabled boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT circle_earning_requires_rate CHECK (NOT earning_enabled OR earn_spend_minor IS NOT NULL);
