ALTER TABLE storefront_content
  ADD COLUMN editorial jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN policy_drafts jsonb NOT NULL DEFAULT '{}';
