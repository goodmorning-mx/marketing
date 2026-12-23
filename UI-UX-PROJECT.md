# UI/UX Project Rules

These rules apply to GoodMarketing and take precedence over [UI/UX Rules](UI-UX-DESIGN.md) when they conflict.

## Scope

Apply these rules within the requested scope. For a repair, restore the intended behavior within the existing interface. A change to the design or flow requires a direct request.

## Stack and dependencies

GoodMarketing uses static HTML, CSS, and vanilla JavaScript. Reuse its shared styles, components, and English/Spanish language handling. Use CSS transitions for simple motion and native browser APIs for more involved interactions. Introducing React, Tailwind, or animation libraries requires approval.

## Approved design system

The December 19 navigation mockups and material and control studies establish the target GoodMarketing design system. Use these specifications for new design work and authorized implementation. Share theme tokens and component styles across desktop and mobile, account creation, Company Setup, Review, and workspace pages. See [design status and reference mockups](docs/STATUS.md#approved-uiux-design-system) for the approved examples and implementation status.

### Color and appearance

Support light and dark modes with a shared semantic palette. Use the language and appearance controls in the interface. Keep the current screen and saved progress when switching either preference. Use the approved GoodMarketing artwork in both appearances.

| Color role | Value |
| --- | --- |
| Brand cyan and primary action | `#00d2ff` |
| Brand blue | `#0091ff` |
| Ice blue and primary hover | `#7ce8ff` |
| Navy | `#0a1020` |
| Deep navy | `#0b2545` |
| Primary action text | `#00131c` |

| Semantic role | Light mode | Dark mode |
| --- | --- | --- |
| Text | `#0b2545` | `#ffffff` |
| Secondary text and placeholders | `#415875` | `#a9b9cb` |
| Divider | `rgba(11,37,69,.16)` | `rgba(148,163,184,.18)` |
| Selected surface | `rgba(0,145,255,.12)` | `rgba(0,145,255,.18)` |
| Selected text | `#0b2545` | `#7ce8ff` |
| Selected edge | `rgba(0,145,255,.21)` | `rgba(0,210,255,.31)` |
| Focus | `#0091ff` | `#00d2ff` |
| Success text and checkmark | `#166534` | `#4ade80` |
| Error text | `#9f1239` | `#fb7185` |
| Error edge | `#be123c` | `#f43f5e` |
| Error surface | `rgba(244,63,94,.045)` | `rgba(244,63,94,.08)` |

Use cyan for the primary action, selected states and focus feedback according to their roles. Pair semantic colors with a text label, icon or other visible state indicator. Preserve readable contrast across the actual composited glass background.

### Glass surfaces and lighting

The approved material treatment uses three reusable CSS glass surfaces. Build each with a translucent tint, subtle top highlight, thin edge, shadow and backdrop blur. Keep the content, labels, and logo crisp above the effect.

| Surface | Light tint | Dark tint | Backdrop filter | Radius | Exterior shadow |
| --- | --- | --- | --- | --- | --- |
| Application shell | `rgba(255,255,255,.48)` | `rgba(10,16,32,.39)` | `blur(15px) saturate(120%)` | 20px | `0 16px 32px` |
| Navigation dock | `rgba(239,250,255,.66)` | `rgba(18,23,33,.65)` | `blur(18px) saturate(140%)` | 20px | `0 10px 24px` |
| Content card | `rgba(255,255,255,.59)` | `rgba(7,17,31,.50)` | `blur(12px) saturate(125%)` | 16px | `0 8px 20px` |

| Surface | Light highlight edge / lower edge | Dark highlight edge / lower edge |
| --- | --- | --- |
| Application shell | `rgba(255,255,255,.87)` / `rgba(11,37,69,.18)` | `rgba(255,255,255,.20)` / `rgba(43,53,69,.65)` |
| Navigation dock | `rgba(255,255,255,.92)` / `rgba(11,37,69,.24)` | `rgba(148,163,184,.28)` / `rgba(43,53,69,.85)` |
| Content card | `rgba(255,255,255,.80)` / `rgba(11,37,69,.15)` | `rgba(148,163,184,.20)` / `rgba(43,53,69,.7)` |

- Use a 1px edge and inset top highlight. Apply the exterior shadow using `rgba(11,37,69,.18)` in light mode and `rgba(0,0,0,.42)` in dark mode.
- Use a softly illuminated ice-blue backdrop in light mode and a smoked navy backdrop in dark mode. The approved light gradient uses `#e9f3fa`, `#b5d6e8`, `#eef8ff`, and `#c9dcf0`, with an overhead ice-blue highlight. The dark gradient uses `#05070d`, `#0b2545`, `#0a1020`, and `#060910`, with an overhead blue highlight. Use the reference mockups for gradient geometry and the subtle reflected light bands.
- The shell frames the application. The dock floats within the navigation hierarchy and uses a selected pill with a restrained cyan/blue tint. Use the dock for onboarding secondary navigation and a compact current-step control on mobile. The onboarding phase indicator remains available throughout the flow.
- Use cards to contain distinct content, forms, choices, or comparisons. The approved reference card has 16px padding; use the spacing scale for larger or denser cards. Reuse the same card material for each applicable page.
- The CSS glass materials are the approved default. Follow the [named glass preset rules](UI-UX-REFERENCE.md#reference-glass-effects) for specifically requested WebGL effects. Maintain a legible tinted surface if backdrop filtering is unavailable.

### Typography

Use **Instrument Sans** with Inter and the system sans-serif stack as fallbacks. Share font resources and type tokens across both modes and languages. Use weights 400, 500, and 600 for the main hierarchy; use 650 for selected navigation items when the variable font supports it. Use the approved logo artwork independently of the interface font.

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Page title | 28px desktop, 26px mobile | 600 | 1.18 |
| Section heading | 18px | 600 | 1.3 |
| Body and introductory copy | 14px | 400 | 1.5 |
| Form label | 13px | 500 | 1.35 |
| Helper and error text | 12px | 400 | 1.4 |
| Button label | 13px | 600 | 1.4 |
| Navigation label | 12px | 500 (650 selected) | 1.25 |
| Form input text | 14px desktop, 16px mobile | 400 | 1.4 |

Use restrained title tracking (`-.03em` for page titles and `-.014em` for section headings), left-aligned headings and body copy, and tabular figures where numbers need to align. Use 16px headings for compact mobile choice and plan cards when needed. Allow Spanish labels to wrap naturally while preserving alignment between peer fields.

### Buttons

Use a 44px minimum target, 12px radius, and 10px vertical / 12px horizontal default padding. Give each action its appropriate semantic treatment.

| Variant | Treatment |
| --- | --- |
| Primary | Cyan fill `#00d2ff`, dark label `#00131c`, thin translucent highlight edge and soft inset highlight. Ice-blue hover `#7ce8ff`. |
| Secondary | Glass dock tint, theme-specific field border and text, subtle inset highlight. Selected-surface tint on hover. |
| Ghost | Transparent surface and selected-text color, selected-surface tint on hover. |
| Disabled | Theme-specific disabled surface and muted label, divider edge, 66% opacity and no exterior shadow. |

Keep one primary action per view. Use clear labels for the next action, save, return and approval. Preserve the button dimensions while showing pending feedback. Use the theme focus color for a visible 2px keyboard outline with 3px offset. Apply the general motion and reduced-motion rules.

### Form fields

Use native text inputs, selects, textareas, checkboxes, and other controls with shared token-based styles. Keep labels outside fields and use placeholders for examples or input hints. Use multiline textareas for descriptions. Align peer labels and fields, including wrapped Spanish labels.

| Field role | Light mode | Dark mode |
| --- | --- | --- |
| Input fill | `rgba(255,255,255,.66)` | `rgba(7,17,31,.62)` |
| Input border | `rgba(11,37,69,.28)` | `#475569` |
| Disabled fill | `rgba(11,37,69,.055)` | `rgba(148,163,184,.08)` |

- Standard fields have a 44px minimum height, 12px radius, 1px border, and 10px / 12px vertical / horizontal padding. Textareas have a 68px minimum height. Keep field labels and helper messages close to their controls.
- On focus, use the theme focus border and a 2px outline made from the focus color at 42% opacity, offset 1px. Preserve the error border during invalid-field focus. Use the error surface and text from the semantic palette and place a localized error message beneath the field. Associate it with the input using `aria-invalid` and `aria-describedby`. Validate on blur or submit and clear the error when corrected.
- Disabled fields use the disabled tint, muted text, divider border and 72% opacity. Make disabled state apparent in the native control semantics. Use 18px checkbox marks within a labeled 44px minimum touch target.
- Use a consistent pending and confirmed-success treatment from the existing workflow rules. Preserve data and the current workflow context through confirmation, retry and review edits.

### Verification

Review desktop and mobile layouts in both light and dark mode, English and Spanish. Check the approved glass hierarchy with the real backdrop, typography and field alignment, label wrapping, readable focus/error/disabled states, and keyboard and touch access. Check that each screen follows the [approved user flow](docs/user-flow.md) and that theme and language changes preserve navigation context. Record implementation and DEV evidence in [status](docs/STATUS.md).

## Approved artwork

Preserve the logo's approved artwork, colors, and clear space. Follow the [social mark usage guide](frontend/assets/brand/social/USAGE.md). Apply glass, shadows, and decorative effects only to the surrounding UI.

For a requested glass preset, follow the [reference glass effects rules](UI-UX-REFERENCE.md#reference-glass-effects). Keep brand marks and labels out of the refracted layer. When a GoodMarketing button sits on a flat, dark background, assess the effect on that surface and get approval before adding backdrop artwork or substituting a different preset.

## Onboarding design

Follow the approved [GoodMarketing user flow](docs/user-flow.md) for the customer journey, phase and secondary navigation, account and setup paths, Review, and workspace handoff. Use the three-phase onboarding header and the shared Company Setup pages with context-appropriate actions. Base navigation mockups and implementation on this workflow.

For onboarding design work, use the [active onboarding design record](docs/STATUS.md#active-onboarding-design). Confirm the approved working copy with its owner and verify Plans & Pricing against that reference before design handoff. The repository preview is available for reviewing the merged implementation.

## Workflow contracts

When a change touches a documented workflow such as checkout, auth, language switching, or approvals, preserve its required steps, states, and confirmations. Show pending feedback immediately when useful, and show success after the workflow's required confirmation.
