ALTER TABLE analytics_targets DROP CONSTRAINT IF EXISTS analytics_targets_period_check;
ALTER TABLE analytics_targets DROP CONSTRAINT IF EXISTS analytics_targets_check;

ALTER TABLE analytics_targets
  ADD CONSTRAINT analytics_targets_period_check
    CHECK (period IN ('1d','7d','28d','30d','365d','lifetime')),
  ADD CONSTRAINT analytics_targets_check
    CHECK ((subject='account' AND subject_id=0 AND period IN ('1d','7d','28d','30d','365d','lifetime')) OR
           (subject='content' AND subject_id>0 AND period='lifetime'));
