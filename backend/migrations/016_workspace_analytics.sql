ALTER TABLE platform_connections
  ADD COLUMN IF NOT EXISTS page_can_analyze BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS analytics_retry_after TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS analytics_targets (
  id BIGSERIAL PRIMARY KEY,
  workspace_id VARCHAR(128) NOT NULL REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
  connection_id INTEGER NOT NULL REFERENCES platform_connections(id) ON DELETE CASCADE,
  destination_id VARCHAR(240) NOT NULL,
  platform VARCHAR(16) NOT NULL CHECK (platform IN ('facebook','instagram')),
  subject VARCHAR(8) NOT NULL CHECK (subject IN ('account','content')),
  subject_id INTEGER NOT NULL,
  period VARCHAR(8) NOT NULL CHECK (period IN ('7d','28d','lifetime')),
  connection_generation INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'collecting',
  reason VARCHAR(60) NOT NULL DEFAULT '',
  next_action_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at TIMESTAMPTZ,
  lease_until TIMESTAMPTZ,
  claim_id UUID,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMPTZ,
  UNIQUE (workspace_id, connection_id, destination_id, subject, subject_id, period),
  CHECK ((subject='account' AND subject_id=0 AND period IN ('7d','28d')) OR
         (subject='content' AND subject_id>0 AND period='lifetime'))
);

CREATE INDEX IF NOT EXISTS ix_analytics_targets_due ON analytics_targets(next_action_at,id);

CREATE TABLE IF NOT EXISTS analytics_snapshots (
  target_id BIGINT NOT NULL REFERENCES analytics_targets(id) ON DELETE CASCADE,
  collection_day DATE NOT NULL,
  collected_at TIMESTAMPTZ NOT NULL,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  coverage VARCHAR(80) NOT NULL,
  metrics JSONB NOT NULL,
  observed_count SMALLINT NOT NULL CHECK (observed_count BETWEEN 0 AND 3),
  PRIMARY KEY (target_id, collection_day)
);
