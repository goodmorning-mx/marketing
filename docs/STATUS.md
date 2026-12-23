# GoodMarketing status

Repository baseline: Marketing `dev` at `021b74951ee4eac7f86a11bec0a2d5c66e5576ea`. Dated observations below describe the revisions tested at the time. See [decisions](DECISIONS.md) for the rationale.

## Bible templates

Four of the ten Bibles have enough recovered material to draft definitions for review. Brand needs a decision on its scope, Audience needs the end of its original list, and Location, Marketing, Campaign, and Content need detailed outlines. The repository contains one Company preview profile. Approved versioned definitions and authenticated write and read coverage across all ten remain open. See the [Bible template status and source index](bibles.md) for source links, template locations, and what remains for each Bible.

## Approved customer user flow

The [GoodMarketing user flow](user-flow.md) is the approved target for account creation, Company Setup, Review, and workspace entry. Account starts with registration. Company Setup offers import and manual paths, with the same six pages available for Review edits and workspace Company Profile management. The three-phase desktop and mobile navigation mockups have been created and updated with the approved design system. Implementation alignment, end-to-end testing, and DEV verification remain pending.

## Approved UI/UX design system

Approved December 19, 2026. The [project design system](../UI-UX-PROJECT.md#approved-design-system) records the light/dark palette, CSS glass shell, dock and card materials, Instrument Sans typography, buttons, form fields and responsive controls. The approval covers these design specimens and their application to the desktop and mobile navigation mockups. The local mockup checks exercised both setup paths, Review editing, appearance and language switching, and illustrative email and URL validation. The mockups simulate the workflow. The local integrated prototype uses the approved navigation and visual system, and the page-by-page visual polish pass is in progress. Repository implementation, a full accessibility audit, and DEV verification remain pending.

The approved references cover the glass materials, typography and controls, and desktop and mobile navigation. The design owner holds the reference studies and active HTML working copy. A team-accessible snapshot is still needed.

## Active onboarding design

The maintained local prototype is the design working copy. Confirm its exact source with the design owner before editing. Review Plans & Pricing against the recorded example with Creator marked Featured Plan, “Save 15% annually,” and the Marketing Plus ad credit. These are prototype examples. [The public pricing page](../frontend/pricing/index.html) records pricing as undecided.

The [signed-out DEV preview](https://dev.marketing.goodmorning.mx/onboarding-preview/) uses the newer repository variant under `frontend/onboarding-preview/next/`. [PR #228](https://github.com/goodmorning-mx/marketing/pull/228) merged the six setup sections and Brand Review polish at `021b7495`. The post-merge [Account flow checks](https://github.com/goodmorning-mx/marketing/actions/runs/50716451371) and [Adapters preservation checks](https://github.com/goodmorning-mx/marketing/actions/runs/50716451426) passed. Factory per-app deployment and rollback history was outside the engineering-record review. The preview uses browser-local draft storage. Authenticated onboarding and a full accessibility audit remain open.

## Done & Verified (Code + CI Tests)

GitHub's Account flow checks and Marketing Adapters preservation workflows passed on Marketing `dev` at `29204fc88d6ade334a1e57b0c01289c43161911d`. [Account CI](https://github.com/goodmorning-mx/marketing/actions/runs/47480143627) · [Adapters CI](https://github.com/goodmorning-mx/marketing/actions/runs/47480143622)

- Migration 020 establishes primary brand identity, removes workspace profiles, and preserves separate appearance storage. PostgreSQL tests cover migration replay, account behavior, and brand assets. [Primary brand change](https://github.com/goodmorning-mx/marketing/pull/169) · [Account flow workflow](../.github/workflows/account-flow.yml)
- Channels implements both Page-linked and Unified Instagram authorization. Fixture tests cover method isolation, account selection, disconnect-first switching, and verified Facebook grant reuse for an empty Page-task lookup. The merge checks passed for the grant reuse repair. [Instagram tests](../backend/tests/test_postgres_meta_connections.py) · [Repair](https://github.com/goodmorning-mx/marketing/pull/201) · [Repair CI](https://github.com/goodmorning-mx/marketing/actions/runs/47051116790)
- Workspace delivery and analytics collection are implemented behind independent, disabled-by-default flags. PostgreSQL and provider fixtures cover delivery confirmation, duplicate-send prevention, and collection permissions, retry, and freshness. [Delivery tests](../backend/tests/test_postgres_publish_worker.py) · [Analytics tests](../backend/tests/test_postgres_analytics.py)
- Account tests cover signup and temporary DEV enrollment blocking when the approved policy version map is empty. [Self-service tests](../backend/tests/test_postgres_self_service.py)

## Verified in DEV

- On December 3, 2026, a fresh DEV Channels load showed the Facebook Page **GoodMarketing** and the Page-linked Instagram account **@usegoodmarketing** connected after the repair. This confirms the connection read-back for those assets. [DEV Channels runbook](meta-publishing.md#check-first-when-a-dev-connect-button-fails)

## Open / Unverified in DEV

- **Unified Business-Portfolio OAuth.** Supply the API-side `META_IG_UNIFIED_LOGIN_CONFIG_ID` and verify the configuration grants `instagram_basic`, `instagram_content_publish`, and `instagram_manage_insights` before setting `META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED=true`. Verify live consent, selection, and a fresh Channels read-back in an authorized DEV workspace with a free Instagram slot. The reviewed Factory DEV manifest lacks these bindings. [DEV setup](meta-publishing.md#dev-shared-app-setup) · [Factory manifest](https://github.com/goodmorning-mx/goodmorning-factory/blob/ae9571fdb13b7f57072506122f8ef24f82cdb706/products/marketing.json)
- **Real provider publishing.** Verify the supervised delivery worker and media ingress, then confirm an authorized pilot delivery against the provider's post or media ID. [Publishing runbook](meta-publishing.md)
- **Real insights collection.** Verify the supervised analytics process and confirm provider metrics, reporting windows, and freshness for authorized pilot assets. [Analytics runbook](meta-analytics.md)
- **Facebook `read_insights` gap.** Facebook Channels OAuth omits the scope and rejects unapproved extras. The collector requires `read_insights`, `pages_read_engagement`, and Page `ANALYZE`; Facebook collection needs an approved path to obtain the required grant. [OAuth](../backend/app/meta_connections.py) · [Collector permission check](../backend/app/analytics.py)
- **Public signup.** `APPROVED_ACCOUNT_POLICY_VERSIONS` remains empty. Approval of the exact Terms of Service and Privacy Policy text and assignment of stable versions are required before registration can open. [Signup gate](../backend/app/self_service.py) · [Policy review](policy-review-drafts.md)
- **Serving SHAs and worker status.** Factory deployment and rollback history for the Marketing DEV `frontend` and `api` at `29204fc88d6ade334a1e57b0c01289c43161911d` was unavailable. Live serving revisions and publish/analytics worker status remain unverified. The reviewed Factory manifest declares the frontend and API, with no worker application. [Verification procedure](dev-architecture.md) · [Factory manifest](https://github.com/goodmorning-mx/goodmorning-factory/blob/ae9571fdb13b7f57072506122f8ef24f82cdb706/products/marketing.json)

## Legacy Compatibility Paths (Do Not Touch Without Plan)

- Preserve direct Instagram OAuth and the legacy `graph.instagram.com` token refresh for existing legacy connections. The Channels UI exposes the two Graph API methods. [Compatibility implementation](../backend/app/meta_connections.py)
- Preserve the `/api/publish/*` adapter for existing callers. Its readiness endpoint reports blocked and job creation records `PROVIDER_NOT_CONFIGURED`. Live workspace delivery uses `/workspace/content/{content_id}/deliveries`. [Adapter](../backend/app/adapters.py) · [Workspace delivery](../backend/app/publish_routes.py)

For historical evidence, consult the [historical MVP implementation ledger](mvp-implementation-ledger.md) when needed.
