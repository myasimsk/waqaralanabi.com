CREATE TABLE preview_operation_rules (
 key text PRIMARY KEY, enabled boolean NOT NULL DEFAULT true,
 hours integer NOT NULL CHECK(hours BETWEEN 1 AND 2160), revision integer NOT NULL DEFAULT 1
);
INSERT INTO preview_operation_rules(key,hours,enabled) VALUES
 ('stock',24,true),('orders',24,true),('payment',12,true),('packing',24,true),
 ('delivery',72,true),('failed',24,true),('returns',24,true),('refund',168,false),
 ('replacement',24,true),('supplier',168,false),('campaign',24,true),('support',24,true),('retention',24,true);
CREATE TABLE preview_operation_runs (
 bucket timestamptz PRIMARY KEY, completed_at timestamptz, state text NOT NULL CHECK(state IN ('running','success','failed')),
 counts jsonb NOT NULL DEFAULT '{}', attempts integer NOT NULL DEFAULT 1,
 requested_by uuid REFERENCES admin_users, failure_code text
);
CREATE TABLE preview_tasks (
 id uuid PRIMARY KEY, workspace text NOT NULL CHECK(workspace IN ('orders','warehouse','inventory','returns','support','finance','marketing')),
 reference text NOT NULL, note text NOT NULL, assignee uuid NOT NULL REFERENCES admin_users,
 assigned_by uuid NOT NULL REFERENCES admin_users, due_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz, completion_note text
);
CREATE TABLE preview_finance_documents (
 id uuid PRIMARY KEY, expense_id uuid REFERENCES preview_expenses, supplier_entry_id uuid REFERENCES preview_supplier_entries,
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 2097152), mime text NOT NULL CHECK(mime IN ('application/pdf','image/png','image/jpeg')),
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(num_nonnulls(expense_id,supplier_entry_id)=1),
 UNIQUE(expense_id),UNIQUE(supplier_entry_id)
);
CREATE TABLE preview_bank_matches (
 payment_id uuid PRIMARY KEY REFERENCES payments, reference text NOT NULL UNIQUE,
 amount_minor bigint NOT NULL CHECK(amount_minor>0), statement_date date NOT NULL,
 matched_by uuid NOT NULL REFERENCES admin_users, matched_at timestamptz NOT NULL DEFAULT now()
);
