CREATE TABLE IF NOT EXISTS goodmarketing_account_consents (
  user_id VARCHAR(36) PRIMARY KEY REFERENCES gm_auth_users(id) ON DELETE CASCADE,
  terms_version VARCHAR(80) NOT NULL,
  privacy_version VARCHAR(80) NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL
);
