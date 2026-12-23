# GoodMarketing user flow

This is the approved target customer journey for navigation design and implementation. See [project status](STATUS.md) for implementation and verification progress, and [UI/UX Project Rules](../UI-UX-PROJECT.md) for design requirements.

## Customer journey

A new customer selects **Create an account** on the public website and completes three onboarding phases before entering the main workspace.

```mermaid
flowchart TD
    A[Public website] --> B[Create an account]
    B --> C[Account Registration]
    C --> D[Plans & Pricing]
    D -->|Paid plan| E[Payment]
    D -->|Free plan| F{Choose setup path}
    E -->|Confirmed| F
    F -->|Import Brand Details| G[Connected Channels]
    G --> I[Import information]
    F -->|Fill it in Myself| H[Company]
    H --> J[Brand Identity]
    J --> K[Products & Services]
    K --> L[Marketing]
    L --> M[Connected Channels]
    M --> N[Media & Content]
    N --> R[Review]
    I --> R
    R -->|Edit| S[Corresponding Company Setup page]
    S -->|Save and return| R
    R -->|Approve| W[Workspace]
    W --> P[Settings / Company Profile]
```

## Phase 1 — Account

1. **Account Registration.** The customer creates an account with email and password. Include the existing email verification and approved policy consent requirements described in [Customer accounts](accounts.md).
2. **Plans & Pricing.** The customer chooses a plan. An explicit plan selection from the public Pricing page carries into account creation, so the customer can proceed to payment without selecting it again. Keep the selected plan visible and editable before confirmation.
3. **Payment.** The customer provides payment details and confirms purchase for a paid plan. Advance to Company Setup when payment is confirmed. For the free Starter plan, skip the payment step.

After account and plan requirements are complete, mark Account as complete and open the Company Setup path selection screen.

## Phase 2 — Company Setup

Start with a choice between **Import Brand Details** and **Fill it in Myself**.

Both paths populate the same company profile, using the same sections, fields, and underlying data. The path selection screen is the entrance to this phase. Show the applicable secondary navigation after the customer chooses a path.

### Path 1 — Import Brand Details

1. The customer enters their website URL and connects their social media accounts using the shared Connected Channels page.
2. Import available website and social information into the company profile. Show progress while the import runs, identify its source on imported fields, and flag missing information or unsuccessful imports for review.
3. When the import finishes, take the customer directly to Review. All six Company Setup pages are available as edit destinations from Review.

### Path 2 — Fill it in Myself

Guide the customer through the six Company Setup pages in order.

1. **Company** — company information.
2. **Brand Identity** — brand details, identity, and appearance.
3. **Products & Services** — the company's offerings.
4. **Marketing** — marketing information and objectives.
5. **Connected Channels** — website and social account connections.
6. **Media & Content** — upload and manage company media and content.

Save progress through each page. On completion of Media & Content, proceed to Review.

## Phase 3 — Review

Both paths converge on the same Review page. Present the saved information from all six Company Setup sections, identifying imported data and missing information where relevant.

- Each section offers an Edit action that opens its corresponding Company Setup page with the current saved values.
- Keep Review active in the phase indicator during edits. The primary action is **Save and return to Review**, which returns the customer to the updated review.
- Allow the customer to repeat edits as needed. Approval is the final action and opens the main workspace after successful confirmation.

## Navigation

### Public website

Use the public navigation for discovery, including Learn More, Pricing, Coming Soon, Sign in, and the Create an account entry point.

### Onboarding header

Selecting Create an account switches to a dedicated onboarding header containing the GoodMarketing logo, a three-phase progress indicator, the EN/ES language switcher, a light/dark appearance switcher, and **Save & exit**. Hide the public marketing navigation for the duration of onboarding.

The phase indicator stays consistent throughout onboarding.

**Account → Company Setup → Review**

Show the active phase and a checkmark for completed phases. Completed phases are progress indicators. Once Account is complete, billing and account changes are managed through account settings. Company Setup information remains editable through Review.

### Secondary navigation

| Current screen or path | Secondary navigation |
| --- | --- |
| Account | Registration · Plans & Pricing · Payment (when required) |
| Company Setup path selection | Hidden |
| Company Setup — import | Connected Channels |
| Company Setup — import in progress | Import progress with feedback |
| Company Setup — manual | Company · Brand Identity · Products & Services · Marketing · Connected Channels · Media & Content |
| Review | Hidden |
| Review — editing | Current Company Setup section with return to Review |

Present secondary navigation in the approved glass dock directly below the onboarding header. Use a compact current-step indicator on mobile. Preserve the phase indicator and clear next, back, and save actions. Implement the labels and states in English and Spanish and in both appearances using the [approved design system](../UI-UX-PROJECT.md#approved-design-system).

### Progress and resumption

Save account and company setup progress as each step is completed. Save & exit leaves the customer at their last successfully saved step ready to resume on sign-in. Returning from a provider connection or a review edit resumes the screen that initiated that action. Show pending and error feedback when saving or other operations fail, and advance only after the required confirmation. An authenticated customer in incomplete onboarding resumes at the appropriate phase. A customer who has completed and approved onboarding enters the workspace.

## Main workspace

After Review approval, the customer enters the main workspace and uses its own persistent navigation. The onboarding header and progress indicator retire. Under workspace settings, **Company Profile** provides access to all six Company Setup pages for ongoing review and updates. Account and billing settings provide management of the customer's account and plan.

Reuse the six shared Company Setup pages and their data across manual onboarding, Review edits and Company Profile settings. The page's navigation and primary action adapt to its context.

| Context | Primary action | Destination |
| --- | --- | --- |
| Manual onboarding | Continue | Next page or Review |
| Import sources | Import Brand Details | Review after import |
| Editing from Review | Save and return to Review | Review |
| Company Profile settings | Save changes | Company Profile |

## Acceptance criteria for navigation design

- Create an account opens Account Registration with the onboarding header.
- Account follows registration, plan selection, and payment as applicable, including free-plan and preselected-plan handling.
- The Company Setup choice precedes the secondary navigation, and each path exposes only the steps needed for that path.
- Manual onboarding visits all six pages in the documented order. Import visits Connected Channels, imports available information, then opens Review.
- Both paths share the same Review and section editors. Review appears once in the phase navigation.
- Editing from Review returns directly to Review with the saved information.
- The desktop and mobile navigation use the shared approved glass and control treatments. Theme and language switching preserve the current navigation context and saved progress.
- Progress and saved inputs survive an exit and sign-in, and Review approval leads to the workspace.
- Workspace Company Profile uses the shared section pages with workspace navigation and save actions.
