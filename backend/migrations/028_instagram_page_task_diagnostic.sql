ALTER TABLE meta_oauth_states
  ADD COLUMN IF NOT EXISTS diagnostic_page_task_lookup JSONB;
