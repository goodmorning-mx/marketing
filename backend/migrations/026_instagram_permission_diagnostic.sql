ALTER TABLE meta_oauth_states
  ADD COLUMN IF NOT EXISTS diagnostic_error_category TEXT,
  ADD COLUMN IF NOT EXISTS diagnostic_recognized_permissions TEXT[],
  ADD COLUMN IF NOT EXISTS diagnostic_unknown_count INTEGER;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'meta_oauth_states'::regclass
                 AND conname = 'meta_oauth_states_diagnostic_shape_check') THEN
    ALTER TABLE meta_oauth_states ADD CONSTRAINT meta_oauth_states_diagnostic_shape_check CHECK (
      (diagnostic_error_category IS NULL AND diagnostic_recognized_permissions IS NULL AND diagnostic_unknown_count IS NULL)
      OR (diagnostic_error_category = 'permissions_unsupported'
          AND diagnostic_recognized_permissions IS NOT NULL
          AND diagnostic_unknown_count IS NOT NULL
          AND diagnostic_unknown_count >= 0)
    );
  END IF;
END $$;
