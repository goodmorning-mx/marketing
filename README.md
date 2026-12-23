# GoodMorning Marketing

Clean starting point for a general-purpose marketing automation platform.

The repository keeps the Factory deployment shape: a frontend application, a
backend API, and a private PostgreSQL resource managed outside Git.

## Engineering handoff

- [Current status](docs/STATUS.md) records the shared revision, preview, and verification gaps.
- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/DECISIONS.md) describe current system boundaries and the reasons behind them.
- [Customer flow](docs/user-flow.md) and [project UI rules](UI-UX-PROJECT.md) describe the approved onboarding target.
- [Bible definitions and source index](docs/bibles.md) records source readiness and the evidence for collection and storage.
- [Working rules](AGENTS.md), [DEV architecture evidence](docs/dev-architecture.md), and [release handoffs](docs/sol-luna-handoffs.md) describe how to work and verify changes.

## Local preview quickstart

With Python 3 installed, run this from the repository root:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory frontend
```

Open the [onboarding preview](http://127.0.0.1:8080/onboarding-preview/next/).
The first screen asks which kind of account to create. The preview runs signed
out and saves draft progress in your browser. Press Ctrl+C in the terminal to
stop the server.

For authenticated routes, use an authorized DEV workspace. See the
[account runtime guide](docs/accounts.md) for setup and the
[Account flow workflow](.github/workflows/account-flow.yml) for the
Nginx image build and smoke checks.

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
- Pricing remains undecided until plan and price information is set.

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

Self-service registration starts at `/register/` when enabled. Email
verification creates one owned workspace. Public signup is currently gated
by the approved policy versions described in [status](docs/STATUS.md#open--unverified-in-dev). Customers sign in at `/login/` and can request a
reset at `/forgot-password/`. The historical demo-request form remains at
`/signup/`. See [the account runtime guide](docs/accounts.md) for configuration
and release prerequisites.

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
