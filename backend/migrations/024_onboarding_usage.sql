CREATE TABLE IF NOT EXISTS goodmarketing_onboarding_usage (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(128) NOT NULL
        REFERENCES gm_auth_organizations(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'openrouter'
        CHECK (provider = 'openrouter'),
    generation_id VARCHAR(200) NOT NULL,
    model VARCHAR(200) NOT NULL,
    input_tokens BIGINT CHECK (input_tokens IS NULL OR input_tokens >= 0),
    output_tokens BIGINT CHECK (output_tokens IS NULL OR output_tokens >= 0),
    cached_tokens BIGINT CHECK (cached_tokens IS NULL OR cached_tokens >= 0),
    provider_cost NUMERIC(24, 12)
        CHECK (provider_cost IS NULL OR provider_cost >= 0),
    customer_charge NUMERIC(24, 12) NOT NULL DEFAULT 0
        CHECK (customer_charge = 0),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (organization_id, generation_id)
);

CREATE INDEX IF NOT EXISTS goodmarketing_onboarding_usage_recorded_at_idx
    ON goodmarketing_onboarding_usage (organization_id, recorded_at DESC);
