CREATE TABLE IF NOT EXISTS platform_connections (
  id BIGSERIAL PRIMARY KEY,
  workspace_id VARCHAR(128) NOT NULL REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
  brand_id INTEGER REFERENCES brands(id) ON DELETE CASCADE,
  platform VARCHAR(16) NOT NULL CHECK (platform IN ('facebook', 'instagram')),
  remote_account_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'disconnected', 'reconnect_required')),
  token_ciphertext TEXT,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  token_expires_at TIMESTAMPTZ,
  generation INTEGER NOT NULL DEFAULT 1 CHECK (generation > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, platform),
  CHECK (status <> 'connected' OR token_ciphertext IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_platform_connections_workspace ON platform_connections(workspace_id, status);

CREATE TABLE IF NOT EXISTS meta_oauth_states (
  state_digest CHAR(64) PRIMARY KEY,
  workspace_id VARCHAR(128) NOT NULL REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
  owner_user_id VARCHAR(128) NOT NULL,
  platform VARCHAR(16) NOT NULL CHECK (platform IN ('facebook', 'instagram')),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  pending_ciphertext TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_meta_oauth_states_expiry ON meta_oauth_states(expires_at);
