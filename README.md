# GoodMorning Marketing

Clean starting point for a general-purpose marketing automation platform.

The repository keeps the Factory deployment shape: a frontend application, a
backend API, and a private PostgreSQL resource managed outside Git.

## Project guides

- [AGENTS.md](AGENTS.md) covers engineering rules and the DEV review path.
- [Status](docs/STATUS.md) tracks what's verified, what remains open, and which onboarding preview is under review.
- [Decisions](docs/DECISIONS.md) records the reasoning behind current technical and product decisions.
- [Architecture](docs/ARCHITECTURE.md) describes the system, shared dependencies, and deployment evidence.
- [Bible templates and sources](docs/bibles.md) tracks the ten shared templates, original sources, and gaps.
- [DEV architecture map](docs/dev-architecture.md), [engineering handoffs](docs/sol-luna-handoffs.md), and [Factory instructions](instructions.md) cover evidence and operations.
- Feature runbooks cover [accounts](docs/accounts.md), [Meta publishing](docs/meta-publishing.md), [Meta analytics](docs/meta-analytics.md), [data deletion](docs/data-deletion-operations.md), and the [brand brief contract](docs/brand-brief-contract.md).

## Social platform logos

For future social platform logo changes, follow the [social platform logo usage guide](frontend/assets/brand/social/USAGE.md). Its scope excludes GoodMarketing's own logo and customer-uploaded company logos.

## Frontend language and account status

- Public frontend pages must be available in English and Spanish.
- Keep the product name GoodMarketing unchanged in every language.
- Use the shared language selector and provide English and Spanish copy for all
  visitor-facing text. The selected language is shared between routes in the
  browser.
- The sign-up route is an early access demo request, not account registration.
- Early access is limited. A submitted request is stored for review; follow-up
  is handled by the team, and a request does not guarantee access.
- The public pricing page says pricing is undecided. The plan amounts and annual discount in the onboarding prototype are for review. [Public pricing page](frontend/pricing/index.html) · [Onboarding review](docs/STATUS.md#active-onboarding-design)

## Early access requests

The bilingual `/signup/` form submits completed requests to the API and stores
them in the existing private PostgreSQL database. The bilingual `/admin/` page
lets authorized staff search requests, mark them as qualified or otherwise,
and keep internal notes. The API creates its additive `demo_requests` table
when the first request or admin list is handled.

Configure `ADMIN_USERNAME` and `ADMIN_PASSWORD` as secret environment values on
the API service before using `/admin/`. The admin API fails closed when either
value is missing. Do not put these values in Git or the frontend. `DATABASE_URL`
must point to the private PostgreSQL resource, and `CORS_ORIGINS` must include
the deployed frontend origin. Staff can follow up using the contact details shown in the admin page.

## Customer accounts

The account registration route at `/register/` leads to email verification and
creation of one owned workspace when public registration is enabled. The current
approved policy-version map is empty, so self-service registration is gated.
Existing customers sign in at `/login/` and request a reset at `/forgot-password/`.
The separate demo-request form remains at `/signup/`. See the [account runtime
guide](docs/accounts.md) for configuration and release prerequisites.

### Onboarding AI usage caps

Staff can read or set a workspace's cap through
`GET /admin/workspaces/{organization_id}/ai-usage` and
`PUT /admin/workspaces/{organization_id}/ai-usage` on the API, using the same
staff authentication described above. For example, a PUT body of
`{"monthly_generation_cap": 100}` allows 100 distinct recorded AI generations
per UTC calendar month. Use `0` to disable AI for the workspace and `null` to
restore unlimited usage, the default for new workspaces.

Both endpoints return the current period (start inclusive, end exclusive),
the cap, and the number of generations used. A chat request rejected at the
cap receives HTTP 429 before the provider is called. If a generation is already running in that
workspace, retry the cap change after it finishes. A reply that uses
inference can count even if a newer manual edit prevents the reply from
updating the draft. Manual onboarding remains available.
