CREATE TABLE IF NOT EXISTS circle_membership_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  tiers jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tiers) = 'array'),
  revision integer NOT NULL DEFAULT 1
);

INSERT INTO circle_membership_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
