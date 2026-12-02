ALTER TABLE meta_oauth_states
  ADD COLUMN IF NOT EXISTS diagnostic_pages_returned INTEGER,
  ADD COLUMN IF NOT EXISTS diagnostic_pages_with_linked_instagram INTEGER,
  ADD COLUMN IF NOT EXISTS diagnostic_pages_with_required_tasks INTEGER,
  ADD COLUMN IF NOT EXISTS diagnostic_accounts_with_valid_profile INTEGER,
  ADD COLUMN IF NOT EXISTS diagnostic_accounts_after_scope_targets INTEGER;

ALTER TABLE meta_oauth_states
  DROP CONSTRAINT IF EXISTS meta_oauth_states_diagnostic_shape_check;

ALTER TABLE meta_oauth_states
  ADD CONSTRAINT meta_oauth_states_diagnostic_shape_check CHECK (
    (diagnostic_error_category IS NULL
      AND diagnostic_recognized_permissions IS NULL
      AND diagnostic_unknown_count IS NULL
      AND diagnostic_pages_returned IS NULL
      AND diagnostic_pages_with_linked_instagram IS NULL
      AND diagnostic_pages_with_required_tasks IS NULL
      AND diagnostic_accounts_with_valid_profile IS NULL
      AND diagnostic_accounts_after_scope_targets IS NULL)
    OR (diagnostic_error_category = 'permissions_unsupported'
      AND diagnostic_recognized_permissions IS NOT NULL
      AND diagnostic_unknown_count IS NOT NULL AND diagnostic_unknown_count >= 0
      AND diagnostic_pages_returned IS NULL
      AND diagnostic_pages_with_linked_instagram IS NULL
      AND diagnostic_pages_with_required_tasks IS NULL
      AND diagnostic_accounts_with_valid_profile IS NULL
      AND diagnostic_accounts_after_scope_targets IS NULL)
    OR (diagnostic_error_category = 'no_eligible_asset'
      AND diagnostic_recognized_permissions IS NULL
      AND diagnostic_unknown_count IS NULL
      AND diagnostic_pages_returned IS NOT NULL AND diagnostic_pages_returned >= 0
      AND diagnostic_pages_with_linked_instagram IS NOT NULL AND diagnostic_pages_with_linked_instagram >= 0
      AND diagnostic_pages_with_required_tasks IS NOT NULL AND diagnostic_pages_with_required_tasks >= 0
      AND diagnostic_accounts_with_valid_profile IS NOT NULL AND diagnostic_accounts_with_valid_profile >= 0
      AND diagnostic_accounts_after_scope_targets IS NOT NULL AND diagnostic_accounts_after_scope_targets >= 0)
  );
