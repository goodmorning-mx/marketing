ALTER TABLE publish_jobs
  ADD COLUMN IF NOT EXISTS workspace_id VARCHAR(128) REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS connection_id INTEGER REFERENCES platform_connections(id),
  ADD COLUMN IF NOT EXISTS connection_generation INTEGER,
  ADD COLUMN IF NOT EXISTS destination_id VARCHAR(240),
  ADD COLUMN IF NOT EXISTS content_revision INTEGER,
  ADD COLUMN IF NOT EXISTS approved_by_user_id VARCHAR(128),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS requested_by_user_id VARCHAR(128),
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS display_timezone VARCHAR(80),
  ADD COLUMN IF NOT EXISTS request_id UUID,
  ADD COLUMN IF NOT EXISTS request_fingerprint CHAR(64),
  ADD COLUMN IF NOT EXISTS next_action_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lease_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS claim_id UUID,
  ADD COLUMN IF NOT EXISTS phase VARCHAR(30),
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS polls INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS container_id VARCHAR(240),
  ADD COLUMN IF NOT EXISTS container_created_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS permalink TEXT,
  ADD COLUMN IF NOT EXISTS media_id BIGINT,
  ADD COLUMN IF NOT EXISTS media_sha256 CHAR(64),
  ADD COLUMN IF NOT EXISTS media_grant_digest CHAR(64),
  ADD COLUMN IF NOT EXISTS media_grant_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_publish_workspace_request_destination
  ON publish_jobs (workspace_id, request_id, platform) WHERE workspace_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_publish_active_revision_destination
  ON publish_jobs (content_id, content_revision, platform)
  WHERE workspace_id IS NOT NULL AND status NOT IN ('cancelled', 'failed');
CREATE INDEX IF NOT EXISTS ix_publish_workspace_due
  ON publish_jobs (next_action_at, id)
  WHERE workspace_id IS NOT NULL AND status IN ('scheduled', 'publishing', 'awaiting_confirmation');
CREATE UNIQUE INDEX IF NOT EXISTS uq_publish_media_grant
  ON publish_jobs (media_grant_digest) WHERE media_grant_digest IS NOT NULL;
