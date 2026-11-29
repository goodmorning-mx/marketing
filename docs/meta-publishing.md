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

### Instagram Graph onboarding candidate

The Channels screen reads per-method readiness through the authenticated connections endpoint. The Facebook Page publishing binding remains separate. For the Page-linked Instagram method, use the shared Meta app ID and secret, the exact allowlisted `META_IG_REDIRECT_URI`, and an Instagram-specific Facebook Login for Business user-token configuration ID in `META_IG_PAGE_LOGIN_CONFIG_ID`. The professional account must be linked to a Page on which the user can create content and view Insights. Only the documented Instagram publishing/Insights scopes and required Page scopes are in scope. A role model that requires ads permissions needs a separate decision.

Unified Login uses the same redirect and app credentials with `META_IG_UNIFIED_LOGIN_CONFIG_ID`. Its configuration must require an Instagram professional account in the customer's owning portfolio. Leave `META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED` off until the Meta app owner verifies that the configuration and review can proceed without messaging or other product permissions. Meta's standard setup lists messaging as required. Fixture success cannot settle app-specific configuration or permissions. Do not bind the standard configuration for this candidate. The candidate does not subscribe to messaging events or request token management permissions. If authorization expires or is revoked, reconnect the affected destination.

Both methods select one server-validated professional account and use Graph v27.0 for publishing and Insights. Switching requires explicitly disconnecting the current Instagram destination. Existing standalone credentials remain readable for legacy delivery and analytics. Use one private supervised worker only after pilot approval and the existing queue check.
