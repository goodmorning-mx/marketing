ALTER TABLE platform_connections
  ADD COLUMN IF NOT EXISTS onboarding_method TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE meta_oauth_states
  ADD COLUMN IF NOT EXISTS onboarding_method TEXT NOT NULL DEFAULT 'legacy';
