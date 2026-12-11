# GoodMorning Marketing

Clean starting point for a general-purpose marketing automation platform.

The repository keeps the Factory deployment shape: a frontend application, a
backend API, and a private PostgreSQL resource managed outside Git.

## Social platform logos

For future social platform logo changes, follow the [social platform logo usage guide](frontend/assets/brand/social/USAGE.md). Its scope excludes GoodMarketing's own logo and customer-uploaded company logos.

## Frontend language and account status

- Public frontend pages must be available in English and Spanish.
- Keep the product name GoodMarketing unchanged in every language.
- Use the shared language selector and provide English and Spanish copy for all
  visitor-facing text. The selected language is shared between routes in the
  browser.
- `/signup/` is the early access demo-request route; `/register/` is the
  separate customer account-registration route. Public registration remains
  gated until the Terms of Service and Privacy Policy are approved.
- Early access is limited. A submitted request is stored for review; follow-up
  is handled by the team, and a request does not guarantee access.

## Plans and pricing

- Starter is free.
- Creator is $29 per user per month, or $24.65 per month billed yearly
  ($295.80 per year).
- Marketing Plus is $79 per user per month, or $67.15 per month billed yearly
  ($805.80 per year).
- Yearly billing applies a 15% discount. These amounts are shown in the
  onboarding preview; checkout is simulated and does not process payments.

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

Public registration starts at `/register/`, followed by email verification and
creation of one owned workspace. Customers sign in at `/login/` and can request a
reset at `/forgot-password/`. The historical demo-request form remains at
`/signup/`. See [the account runtime guide](docs/accounts.md) for configuration
and release prerequisites.

### Onboarding AI usage caps

To preview onboarding with its styles and browser storage working, serve the
static frontend over HTTP from the repository root:

```sh
python3 -m http.server 8000 --directory frontend
```

Then open <http://127.0.0.1:8000/onboarding-preview/>. Opening
`frontend/onboarding-preview/index.html` directly as a `file://` URL does not
resolve the page's root-relative stylesheets and assets.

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
