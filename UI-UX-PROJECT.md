# UI/UX Project Rules

These rules apply to GoodMarketing and take precedence over [UI/UX Rules](UI-UX-DESIGN.md) when they conflict.

## Scope

Apply these rules within the requested scope. For a repair, restore the intended behavior within the existing interface. A change to the design or flow requires a direct request.

## Stack and dependencies

GoodMarketing uses static HTML, CSS, and vanilla JavaScript. Reuse its shared styles, components, and English/Spanish language handling. Use CSS transitions for simple motion and native browser APIs for more involved interactions. Introducing React, Tailwind, or animation libraries requires approval.

## Approved artwork

Preserve the logo's approved artwork, colors, and clear space. Follow the [social mark usage guide](frontend/assets/brand/social/USAGE.md). Apply glass, shadows, and decorative effects only to the surrounding UI.

For a requested glass preset, follow the [reference glass effects rules](UI-UX-REFERENCE.md#reference-glass-effects). Keep brand marks and labels out of the refracted layer. When a GoodMarketing button sits on a flat, dark background, assess the effect on that surface and get approval before adding backdrop artwork or substituting a different preset.

## Onboarding design

For onboarding design work, start with the working copy recorded in the local `docs/STATUS.md` Active onboarding design section. Verify Plans & Pricing against its reference before handoff. If the local record or source is unavailable, use the [published DEV preview](https://dev.marketing.goodmorning.mx/onboarding-preview/) for review and obtain the active working-copy path before editing the design.

## Workflow contracts

When a change touches a documented workflow such as checkout, auth, language switching, or approvals, preserve its required steps, states, and confirmations. Show pending feedback immediately when useful, and show success after the workflow's required confirmation.
