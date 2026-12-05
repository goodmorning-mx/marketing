CREATE TABLE IF NOT EXISTS goodmarketing_company_onboarding (
    organization_id VARCHAR(128) PRIMARY KEY REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    draft JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
