-- Make the primary brand the single customer-facing name for each account.
-- Keep an existing primary brand, otherwise promote the oldest existing brand,
-- and fall back to the former workspace profile or organization name.
UPDATE brands b
SET is_primary = true
WHERE b.id = (
  SELECT candidate.id
  FROM brands candidate
  WHERE candidate.tenant_id = b.tenant_id
  ORDER BY candidate.created_at, candidate.id
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM brands current_primary
  WHERE current_primary.tenant_id = b.tenant_id AND current_primary.is_primary = true
);

INSERT INTO brands (tenant_id, name, website, industry, summary, audience, tone, goal,
  positioning, offers, message, metrics, target_date, growth_timeline, platforms, is_primary, revision)
SELECT o.id, COALESCE(NULLIF(p.display_name, ''), o.name), '', '', '', '', '', '', '', '', '', '', '', '', '[]', true, 1
FROM gm_auth_organizations o
LEFT JOIN goodmarketing_workspace_profiles p ON p.organization_id = o.id
WHERE NOT EXISTS (SELECT 1 FROM brands b WHERE b.tenant_id = o.id AND b.is_primary = true);

UPDATE gm_auth_organizations o
SET name = b.name
FROM brands b
WHERE b.tenant_id = o.id AND b.is_primary = true AND o.name IS DISTINCT FROM b.name;

UPDATE gm_auth_memberships
SET permissions = (permissions::jsonb - 'workspace:name:update')::json
WHERE permissions::jsonb ? 'workspace:name:update';

DROP TABLE IF EXISTS goodmarketing_workspace_profiles;
