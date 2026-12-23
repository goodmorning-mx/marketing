# UI/UX Rules

[UI-UX-PROJECT.md](UI-UX-PROJECT.md) overrides this file. Libraries, card examples, glass presets, and sources are in [UI-UX-REFERENCE.md](UI-UX-REFERENCE.md). Read the reference only when picking a library, building cards, or implementing a named glass effect.

## Tokens

- Spacing: 4 8 12 16 24 32 48 64 96. Nothing off-scale. Use `gap` instead of sibling margins.
- Radii: 8 12 16 20. Concentric: outer = inner + padding.
- Touch targets: 44px minimum, 8px apart.

## Layout

- Space between groups > space within a group.
- Card padding 16/24/32, consistent for each card type. Card gap 16–24. In-card pairs 4–8, groups 16–24. Page margin 16/24/32–40. Sections 48–64.
- No nested cards. Use cards only for distinct, actionable, or compared content. One height per card type. Truncate overflow while preserving access to the full content.
- Left-align text. Share edges and baselines across cards. Pin actions to the card bottom. Use `tabular-nums` for numbers.
- Body text 45–75 characters wide, line-height 1.4–1.6. Container queries for card layout.
- One primary action per view. Style the rest as secondary or ghost. Dim inactive elements while maintaining text contrast.
- Icon-only controls get `aria-label` and a small visible label if ambiguous. Sticky action bar on long forms.

## Flow

- Cut choices (Hick). Make the next step big and close (Fitts).
- Feedback under 400ms. Use a pending state for longer operations.
- Show success only after the workflow confirms. Optimistic updates only if reversible.
- Validate inline under the field on blur or submit (`aria-describedby`).

## Motion

**Always**

- Enter/exit uses ease-out `cubic-bezier(0.23,1,0.32,1)`. Movement uses ease-in-out `cubic-bezier(0.77,0,0.175,1)`.
- 120–200ms small, 200–300ms panels. Animate `transform` and `opacity` only.
- Press scale 0.97. Start scale entrances at 0.9–0.95.
- Expand in place and crossfade contents. Popovers use origin-aware `transform-origin`.
- Keep key presses, repeated toggles, and follow-up tooltips immediate. Frequent interactions need minimal motion.
- Avoid sub-pixel jumps and text reflow. Honor `prefers-reduced-motion`. Provide feedback independent of hover.

**Judgment (occasional use only)**

Success pulse paired with a visible state change, blurred icon crossfade, rubber band at drag edges, mask wipe entrance, drag lift (scale 1.03 + shadow), stagger 30–60ms, hover parent moves child, arc paths.

## Avoid (reads as generated)

Identical card grids, neon glow, meteors, heavy blur, off-scale padding, centered body text, purposeless hover effects, layout shift.

## Done checklist

1. Spacing and radii on scale and concentric?
2. One primary action, 44px targets, visible focus?
3. Feedback under 400ms, with pending/success/failure distinct?
4. Motion follows the rules, reduced motion handled?
5. Project rules in `UI-UX-PROJECT.md` still met?
