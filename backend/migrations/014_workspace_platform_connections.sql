-- Extend the original brand-scoped table in place. Legacy rows, including the
-- platform='meta' records, remain attached to their brand and get workspace_id NULL.
ALTER TABLE platform_connections
  ALTER COLUMN brand_id DROP NOT NULL,
  ALTER COLUMN token_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS workspace_id VARCHAR(128),
  ADD COLUMN IF NOT EXISTS name VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS scopes TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS generation INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'platform_connections'::regclass
                 AND conname = 'platform_connections_workspace_id_fkey') THEN
    ALTER TABLE platform_connections ADD CONSTRAINT platform_connections_workspace_id_fkey
      FOREIGN KEY (workspace_id) REFERENCES gm_auth_organizations(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'platform_connections'::regclass
                 AND conname = 'platform_connections_generation_check') THEN
    ALTER TABLE platform_connections ADD CONSTRAINT platform_connections_generation_check CHECK (generation > 0);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_connections_workspace_platform
  ON platform_connections(workspace_id, platform) WHERE workspace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_platform_connections_workspace ON platform_connections(workspace_id, status)
  WHERE workspace_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS meta_oauth_states (
  state_digest CHAR(64) PRIMARY KEY,
  workspace_id VARCHAR(128) NOT NULL REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
  owner_user_id VARCHAR(128) NOT NULL,
  platform VARCHAR(16) NOT NULL CHECK (platform IN ('facebook', 'instagram')),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  invalidated_at TIMESTAMPTZ,
  pending_ciphertext TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE meta_oauth_states ADD COLUMN IF NOT EXISTS invalidated_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS ix_meta_oauth_states_expiry ON meta_oauth_states(expires_at);
