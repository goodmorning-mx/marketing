CREATE TABLE IF NOT EXISTS goodmarketing_onboarding_usage_limits (
    organization_id VARCHAR(128) PRIMARY KEY
        REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
    monthly_generation_cap INTEGER
        CHECK (monthly_generation_cap IS NULL OR monthly_generation_cap >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
