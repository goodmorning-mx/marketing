# UI/UX Reference

Read on demand. Check each license before a commercial launch. [UI-UX-PROJECT.md](UI-UX-PROJECT.md) takes precedence.

## Stack and libraries

Projects with an established stack follow that stack and reuse existing components. New projects without an established stack default to React, Tailwind CSS, and TypeScript. Use shadcn/ui where it fits so the project owns the component source. Use CSS transitions for simple effects, Motion for gestures and layout transitions, and GSAP for timelines or scroll choreography.

- **Animation:** [Motion](https://motion.dev) (MIT), [GSAP](https://gsap.com) (free, with restrictions on competing animation builders), [AutoAnimate](https://auto-animate.formkit.com) (MIT).
- **Components (copy-paste, shadcn CLI):** [shadcn/ui](https://ui.shadcn.com), [Kokonut UI](https://kokonutui.com) (free set MIT, some Pro), [Magic UI](https://magicui.design), [React Bits](https://reactbits.dev), [Cult UI](https://www.cult-ui.com) (MIT), [Aceternity UI](https://ui.aceternity.com), [Animate UI](https://animate-ui.com). Verify the license for the selected component.
- **Primitives:** [Radix UI](https://www.radix-ui.com), [Base UI](https://base-ui.com), [cmdk](https://cmdk.paco.me), [Sonner](https://sonner.emilkowal.ski), [Vaul](https://vaul.emilkowal.ski), [tw-animate-css](https://github.com/Wombosvideo/tw-animate-css).
- **Address autocomplete:** [Photon](https://photon.komoot.io) (free, fair use: debounce 250–300ms, cache), [Geoapify](https://www.geoapify.com) (free tier). The [public Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) prohibits autocomplete. Check current service terms and limits.
- **Glass:** [Charles liquid-glass presets and documentation](https://github.com/LemonFace0309/charles-skills/tree/6e49ac2c81d8a661db6e6f3c7c40c45850c0f11a/skills/drops/charles-liquid-glass). Keep approved brand artwork outside the glass effect. Follow the preset verification rules below.

## Card examples

Restyle to project tokens, honor reduced motion, and check Pro status. Install components only with the project-approved stack.

1. Cult UI Expandable (grows in place): `pnpm dlx shadcn@latest add @cult-ui/expandable`
2. [Kokonut Currency Transfer](https://kokonutui.com/docs/cards/currency-transfer) (odometer amounts, live rate).
3. Kokonut Flick Card (drag/flick, lift and shadow): `npx shadcn@latest add @kokonutui/card-flip`
4. [Kokonut Notification Stack](https://kokonutui.com/docs/cards/notification-stack) (fans on hover, swipe away).
5. [Magic UI Magic Card](https://magicui.design/docs/components/magic-card) (cursor spotlight, low intensity, one focal card).

Avoid Neon Gradient Card and similar glow cards.

## Reference glass effects

Use whichever preset the user chooses from the [pinned WebGL 2 reference](https://github.com/LemonFace0309/charles-skills/blob/6e49ac2c81d8a661db6e6f3c7c40c45850c0f11a/skills/drops/charles-liquid-glass/kit/liquid-glass.js). Record the chosen preset, source revision, target surface, and backdrop in the design notes or handoff. Get approval before substituting a different preset or a CSS treatment.

| Preset | What to verify against the reference |
| --- | --- |
| **Prism Warp** (`prism`) | Clearly bent detail near the rim and visible separation of red, green, and blue at high-contrast edges. |
| **Deep Dome** (`dome`) | Strong blur in the center with sharper, visibly bent detail at the rim. |
| **Clear Crystal** (`crystal`) | A clear center with minimal blur, visible refraction at the rim, and subtle color separation. |
| **Frost Veil** (`frost`) | A softly blurred, lightly tinted backdrop. The reference sets refraction to zero. |

- **Backdrop and controls.** Identify what the lens can actually sample. The reference redraws selected background layers into a canvas. Its rainbow comes from the underlying artwork. A plain dark surface provides few visible details to bend. Keep button labels, focus rings, and hit targets above the refracted layer. Ask for approval before adding artwork or moving functional text into the sampled backdrop.
- **Verification.** Compare the selected preset with the reference in a browser using a high-contrast test backdrop. Check the chosen preset against its row in the table. Then check the approved page at its intended sizes for legibility, keyboard and touch access, and reduced-motion behavior. If the renderer uses its CSS fallback, record that outcome and the reason. Report the preset as verified only when its reference behavior was observed.

## Sources

[Atlassian Spacing](https://atlassian.design/foundations/spacing) · [Siteimprove Spacing](https://fancy.siteimprove.com/foundations/spacing/) · [Material cards](https://m1.material.io/components/cards.html) · [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
