# GoodMarketing decisions

## Static frontend

The frontend uses static HTML, CSS, and vanilla JavaScript. The Dockerfile copies assets into Nginx 1.27 Alpine and uses `VITE_API_URL` in the Nginx runtime template. Factory's `Perfil frontend: react` metadata coexists with this static build. Node.js runs checks and tests. [Frontend image](../frontend/Dockerfile) · [Nginx config](../frontend/nginx.conf) · [Factory instructions](../instructions.md)

## Primary brand identity and separate appearance

Migration 020 makes the primary brand the source of the workspace's customer-facing name. It preserves an existing primary brand, otherwise promotes the oldest existing brand, or creates one using the former profile display name or organization name. It synchronizes the organization name, removes the standalone `workspace:name:update` permission, and drops `goodmarketing_workspace_profiles`. Brand appearance remains in `goodmarketing_brand_appearances`, with fonts in `goodmarketing_brand_fonts`. [Migration 020](../backend/migrations/020_primary_brand_identity.sql) · [Appearance storage](../backend/app/main.py) · [Primary brand change](https://github.com/goodmorning-mx/marketing/pull/169)

## Instagram Channels authorization

Channels offers two Instagram methods through the Facebook Graph API. Unified Login (`unified`) uses the owning Meta business portfolio and a system-user token. Facebook Login (`facebook_page`) discovers an eligible professional Instagram account linked to a Facebook Page. Each path has separate readiness and configuration. Switching methods requires disconnecting the current Instagram destination. The legacy direct Instagram OAuth and refresh path remains for compatibility. [Graph onboarding](../backend/app/instagram_onboarding.py) · [Channels UI](../frontend/workspace/meta-channels.js) · [Legacy credentials and refresh](../backend/app/meta_connections.py)

## Page-linked Instagram grant reuse

In DEV, direct Page discovery found the linked Instagram account while the completed `/me/accounts` task lookup returned zero rows. The Page-linked flow can reuse the workspace's existing Facebook grant for the same Page only after a successful empty lookup, with verified scopes and `CREATE_CONTENT`, `ANALYZE`, and `MESSAGING` task evidence. It also checks that token metadata matches the app, Page, and consenting user, and that scope targets permit the asset. Selection rechecks the connection and grant generation. Failed lookups, insufficient returned tasks, and missing or conflicting proof fail closed. [Grant reuse](../backend/app/instagram_onboarding.py) · [Selection checks](../backend/app/meta_connections.py) · [Repair](https://github.com/goodmorning-mx/marketing/pull/201)

## Facebook Insights permission

Facebook Channels OAuth requests `pages_show_list`, `pages_manage_posts`, and `pages_read_engagement`, even when analytics is enabled. The callback accepts Meta's default `public_profile` and rejects `read_insights` as an unapproved extra. Facebook collection requires `read_insights` and `pages_read_engagement` plus the Page's `ANALYZE` task, so rollout needs separate approved permission handling for the collector. [Facebook OAuth](../backend/app/meta_connections.py) · [Collector permissions](../backend/app/analytics.py) · [OAuth regression tests](../backend/tests/test_postgres_meta_connections.py)

## Factory and Coolify ownership

Marketing owns application code and integrates changes by PR into `dev`. Factory owns provisioning, Coolify deployment, and production promotion. Sol verifies GitHub CI at the target commit and matches Factory's per-app deployment and rollback records to the Marketing revision, then checks deployed behavior. Record evidence gaps and continue independent work. Never ask the user for Coolify access, credentials, or history exports. Contact a Factory operator only with explicit authorization. [Factory instructions](../instructions.md) · [DEV evidence procedure](dev-architecture.md) · [Sol and Luna handoffs](sol-luna-handoffs.md)
