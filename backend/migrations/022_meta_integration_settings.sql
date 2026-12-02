CREATE TABLE IF NOT EXISTS goodmarketing_meta_integration_config (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  client_id VARCHAR(64) NOT NULL,
  client_secret_ciphertext TEXT NOT NULL,
  fb_config_id VARCHAR(64) NOT NULL,
  ig_page_config_id VARCHAR(64) NOT NULL,
  fb_redirect_uri VARCHAR(512) NOT NULL,
  ig_redirect_uri VARCHAR(512) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
