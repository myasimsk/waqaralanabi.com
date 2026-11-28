CREATE TABLE preview_expenses (
  id uuid PRIMARY KEY,
  description text NOT NULL CHECK (char_length(description) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (category IN ('shipping','marketing','supplies','operations','other')),
  expense_date date NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor BETWEEN 1 AND 10000000000),
  recorded_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  voided_at timestamptz,
  void_reason text
);
CREATE INDEX preview_expenses_date_idx ON preview_expenses (expense_date DESC,recorded_at DESC);
