# GoodMarketing status

Guide audit updated December 16, 2026. Individual verification dates and revisions are recorded below. See [decisions](DECISIONS.md) for the rationale behind the current design and the [README guide index](../README.md#project-guides) for related runbooks.

## Bible templates

Company, Product, and Service already have documented folder and file designs. Character also has a built, versioned Alexander example package. The [shared Bible folder](../templates/bibles/README.md) now contains six recovered definitions and the existing Company runtime preview profile. Brand needs a decision on the recovered scope, Audience needs the end of its original list, and Location, Marketing, Campaign, and Content need their detailed outlines. See the [Bible template status and source index](bibles.md) for source links, template locations, and what remains for each Bible.

## Active onboarding design

The editable design was verified against the December 11, 2026 screenshot. Its source is machine-local. The repository preview on `dev` still has six setup steps. Draft PR #222 proposes five Company Setup sections, simulated registration and payment, and example plan pricing. The PR is open and on hold for review. [Open the local design preview](http://127.0.0.1:8769/onboarding-working-copy.html) · [DEV preview source](https://github.com/goodmorning-mx/marketing/tree/29204fc88d6ade334a1e57b0c01289c43161911d/frontend/onboarding-preview) · [Draft PR #222](https://github.com/goodmorning-mx/marketing/pull/222)

- **Source file** `~/.codex/visualizations/2026/12/10/01a25f55-6b3d-7933-a5e0-105f03fd06c7/onboarding-working-copy.html`. Keep the adjacent logo images available. `onboarding-plan-details.html` in the same directory is the earlier source prototype.
- **Screen to verify** Plans & Pricing shows a dark grid, a cyan **Featured Plan** treatment on Creator, **Save 15% annually**, and **“Compare features and find the right fit for your business.”** Marketing Plus lists **“One time $5 credit for each ad platform.”**
- **Collaborator access** The local URL requires the recorded files and a running preview server. Use the draft PR for shared implementation review. The editable working copy still needs a team-accessible source location if it is to be reused from another machine.

If the design preview server has stopped, run the following command in a terminal and keep it running while the preview is open. HTTP with UTF-8 preserves the feature checkmarks, and serving the source directory keeps the relative logo paths working.

```sh
cd "$HOME/.codex/visualizations/2026/12/10/01a25f55-6b3d-7933-a5e0-105f03fd06c7"
python3 - <<'PY'
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class PreviewHandler(SimpleHTTPRequestHandler):
    def guess_type(self, path):
        content_type = super().guess_type(path)
        if content_type == "text/html":
            return "text/html; charset=utf-8"
        return content_type

ThreadingHTTPServer(("127.0.0.1", 8769), PreviewHandler).serve_forever()
PY
```

Open the preview URL above in the current chat's in-app browser. Verify the visible Plans & Pricing screen before handing it off.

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
- **Campaign draft deletion.** On December 4, 2026, a signed-in DEV draft showed Edit plan, View campaign calendar, and Archive campaign. Delete draft was absent. The journey register tracks the unresolved gap. [DEV journey evidence](https://github.com/goodmorning-mx/marketing/blob/29204fc88d6ade334a1e57b0c01289c43161911d/frontend/dev/architecture/journeys.json#L309)
- **Serving SHAs and worker status.** Factory deployment and rollback history for Marketing DEV `frontend` and `api` at `29204fc88d6ade334a1e57b0c01289c43161911d` remains unavailable. The December 16 Factory manifest review confirmed `frontend` and `api` declarations and no separate worker application. Serving revisions and publish and analytics worker supervision remain unverified. [Verification procedure](dev-architecture.md) · [Reviewed Factory manifest](https://github.com/goodmorning-mx/goodmorning-factory/blob/e11dcbc8d92cfd9a4cd3d060cbaf8f86094a5c08/products/marketing.json)

## Legacy Compatibility Paths (Do Not Touch Without Plan)

- Preserve direct Instagram OAuth and the legacy `graph.instagram.com` token refresh for existing legacy connections. The Channels UI exposes the two Graph API methods. [Compatibility implementation](../backend/app/meta_connections.py)
- Preserve the `/api/publish/*` adapter for existing callers. Its readiness endpoint reports blocked and job creation records `PROVIDER_NOT_CONFIGURED`. Live workspace delivery uses `/workspace/content/{content_id}/deliveries`. [Adapter](../backend/app/adapters.py) · [Workspace delivery](../backend/app/publish_routes.py)

For historical evidence, consult the [archived MVP implementation ledger](mvp-implementation-ledger.md) when needed.
