# Marketing Meta publishing

One workspace can connect one Facebook Page and one Instagram professional account. The owner submits a delivery per approved content revision and destination. The API saves the due time as PostgreSQL `TIMESTAMPTZ` and stores the chosen IANA zone for display. Publish now uses the current UTC instant. Campaign review and calendar show each destination separately, including partial outcomes.

## Worker execution

Run the API startup migrations before starting a supervised worker from the same backend image and revision.

```sh
python -m app.publish_worker
```

The process polls PostgreSQL and needs the API's private `DATABASE_URL`. It does not start inside an API replica. `--once` processes at most one due step for diagnostics. The worker skips locked rows, commits a claim with a lease, and records send intent before making a Graph mutation. The dispatch transaction locks the job, approved content, campaign and destination. It rechecks ownership, revision, approval, connection generation, destination and media identity. Cancellation, disconnection, archive and approval changes stop unsent jobs. A request already handed to Meta can still resolve after such a change. The worker handles delivery history separately from editable draft state.

Graph responses are confirmed against a provider ID before marking a job published. A committed send intent with an unknown outcome is never replayed. A Facebook delivery without a canonical ID remains awaiting confirmation. Instagram checks the container status after an uncertain publish. A container marked published without its published media ID remains awaiting confirmation. A quota or readiness read may be retried within the documented limits. The worker also checks Instagram container expiry and preflight quota, uses bounded backoff and refreshes eligible Instagram tokens near expiry during delivery or idle polling. Inspect the destination before taking any manual action on an ambiguous delivery.

## Configuration for a later release

- Use separate approved Facebook Login for Business and Business Login for Instagram application settings. Configure `META_CLIENT_ID`, `META_CLIENT_SECRET`, `META_FB_LOGIN_CONFIG_ID` and `META_REDIRECT_URI` for Facebook. Configure `META_IG_CLIENT_ID`, `META_IG_CLIENT_SECRET` and `META_IG_REDIRECT_URI` for Instagram. Register the exact HTTPS frontend redirect `/workspace/channels/oauth/` with each product. Keep application secrets in the API environment.
- Supply the same backend-only `META_TOKEN_ENCRYPTION_KEY` Fernet key to the API and worker. Keep it stable across restarts. Plan credential re-encryption before rotating it.
- Set `MARKETING_META_MEDIA_ORIGIN` to the public HTTPS API origin reachable by Meta. The attempt URL authorizes only the selected private upload and revision during a short, revocable window. Preserve TLS and HEAD/Range handling. Exclude `/publish-media/` request targets and OAuth callback query strings from ingress and proxy logs. Application access logging is suppressed for these credential-bearing paths.
- Set `MARKETING_META_PUBLISH_ENABLED=true` on API and worker only after the app configuration, media ingress and supervised worker are ready. With the flag unavailable, the API preserves delivery history and cancellation while declining new scheduling. The later rollout needs a supervised worker execution target with private PostgreSQL access and outbound Meta HTTPS.
- Before the live pilot, verify app ownership, Meta app mode and scopes, the Page's `CREATE_CONTENT` task, Instagram professional-account access and redirect behavior. Verify real content fetch and publication in Step 9. Fixture responses exercise the contracts without granting provider approval or proving live delivery.

The Graph paths target v27.0. The provider contracts are documented in [Page Feed](https://developers.facebook.com/docs/graph-api/reference/page/feed/), [Page Photos](https://developers.facebook.com/docs/graph-api/reference/page/photos/), [Page Post](https://developers.facebook.com/docs/graph-api/reference/page-post/), [Instagram Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login), [Instagram Content Publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing) and [Instagram Publishing Limits](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit).

### Page-linked Instagram authorization

The Channels screen reads per-method readiness through the authenticated connections endpoint. For Facebook and Page-linked Instagram connections, use the shared Meta app ID and secret, the exact allowlisted DEV redirect, and separate Facebook Login for Business user-token configuration IDs. The Facebook config requests `pages_show_list`, `pages_manage_posts`, and `pages_read_engagement`. The Page-linked Instagram config requests `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, and `pages_read_engagement`. Do not require a Page asset in either saved configuration; the workspace owner chooses from their own eligible assets during connection. The API rejects extra OAuth scopes beyond those approved here (apart from Meta's default `public_profile`).

The API verifies the granted scopes and preserves its asset task requirements: Facebook Pages must include `CREATE_CONTENT` and `MESSAGING`; Page-linked Instagram Pages must include `CREATE_CONTENT`, `ANALYZE`, and `MESSAGING`. No messaging permission scope was approved, so Meta may withhold the messaging task and the API will reject an ineligible Page. Unified Login remains gated until its minimum permissions are explicitly confirmed. Keep publishing disabled unless a separate release explicitly enables the supervised worker.

### DEV shared app setup

The DEV-only setup page is `/admin/meta-setup/`; it requires a signed-in, active Marketing account for the explicitly allowlisted operator email. It is not available in other environments. Normal customer owners cannot read or change the shared configuration. Save the shared app ID, secret and separate Facebook/Page-linked Instagram config IDs there. The API stores the secret encrypted in private PostgreSQL and returns only boolean readiness indicators. The encryption root is the high-entropy PostgreSQL password already provided to the running API as `DATABASE_URL`; domain-separated Fernet keys are derived at runtime and are not stored in the database. The database must remain private. If its credential is changed, re-enter the shared app setup and reconnect workspaces whose token key was derived from the old credential.

The approved user-token Facebook Login for Business config is `1666377884860360`. The older `1149238550807431` config was created as a system-user config and cannot satisfy the user-token connection path; keep it out of this DEV setup. Page-linked Instagram uses its own separate config ID.

For compatibility, non-empty environment values override saved values field by field; an empty or unset environment variable falls back to the Marketing-owned DEV setting. An invalid non-empty `META_TOKEN_ENCRYPTION_KEY` fails closed. When that key is absent, DEV derives a stable workspace-token key from the same deployment root. Existing deployments with environment-based settings and an explicit token key keep their current precedence and key behavior.

Unified Login remains gated by `META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED`; do not bind it to the Page-linked Instagram configuration. Switching Instagram methods requires explicitly disconnecting the current destination. If authorization expires or is revoked, reconnect the affected destination.
