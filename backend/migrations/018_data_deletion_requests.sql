CREATE TABLE IF NOT EXISTS goodmarketing_data_deletion_requests (
  id UUID PRIMARY KEY,
  receipt_digest CHAR(64) NOT NULL UNIQUE,
  user_id VARCHAR(36),
  workspace_id VARCHAR(128),
  scope TEXT NOT NULL CHECK (scope IN ('account', 'facebook', 'instagram')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'declined')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  disposition TEXT CHECK (disposition IN ('withdrawn', 'ownership_changed', 'shared_workspace'))
);
