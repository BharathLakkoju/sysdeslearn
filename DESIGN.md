# Design System: SysDesign Dojo

## 1. Visual Theme & Atmosphere

A zinc architecture studio that happens to be a practice gym. Density sits at Daily App Balanced (5) on library, learn, and mock pages, then snaps to Cockpit Dense (8) inside the problem builder. Variance is Offset Asymmetric (7). Motion is Fluid CSS (5) on reading surfaces and Static Restrained (1) on the builder canvas.

The mood is disciplined, spatial, and diagrammatic. Surfaces feel like a well-lit drafting room by day and a dim wiring bench at night. Copper is the only live color. It marks the selected wire, the primary action, and the one tile that is under load. Everything else is zinc.

Heroes are left-aligned. The first line of a page is a claim, not a slogan. One primary action. No second “learn more” ghost. Where a headline needs punctuation, drop a small inline board snapshot at cap-height (rounded 0.35rem, never overlapping the type).

Studio is a different climate, not a different brand. Full-bleed charcoal field `#0C0D10`. No page scroll. No cascade reveals. Nodes and wires carry the motion the user creates.

## 2. Color Palette & Roles

- **Paper Canvas** (#FAFAFA) — Light-mode page background
- **Pure Surface** (#FFFFFF) — Cards, menus, control shells
- **Ink Zinc** (#18181B) — Primary text, favicon field, dark control chrome
- **Studio Void** (#0C0D10) — Builder canvas only. Never pure black
- **Muted Steel** (#64748B) — Secondary text in light mode only
- **Ash Read** (#C5CBD4) — Secondary text in dark mode. Must stay above 7:1 on Night Canvas
- **Node Slate** (#3F3F46) — Idle nodes, unselected tiles
- **Whisper Border** (rgba(228,228,231,0.7) light / #2C3340 dark) — 1px structural lines
- **Night Canvas** (#14161C) — Dark page background. Lifted charcoal, not pitch black
- **Night Surface** (#1C2029) — Dark cards, menus, control shells
- **Paper Ink** (#F1F3F6) — Primary text in dark mode
- **Forge Copper** (#C56A3A) — Single accent. CTAs, focus rings, selected wires, live tile, favicon trace. Saturation ~55%
- **Forge Copper Lit** (#D4895C) — Accent text and hover on Night Canvas
- **Forge Copper Pressed** (#A8542C) — Primary button rest fill in light
- **Signal Red** (#E11D48) — Invalid wire only. Not a second brand color

Dark mode uses Night Canvas, Night Surface, Paper Ink, and Ash Read. Studio Void stays the builder field only. Do not mix warm cream palettes with this zinc system. Do not reintroduce indigo `#6366F1` or `#4F46E5`.

## 3. Typography Rules

- **Display:** Geist — Track-tight (`-0.04em`), weight 600–700, size via `clamp(2rem, 4vw, 3.25rem)`. Hierarchy by weight and Ink vs Copper, not by screaming scale
- **Body:** Geist — 1rem minimum, leading 1.6, measure 65ch. Muted Steel for supporting copy
- **Mono:** Geist Mono — Counts, slugs, latencies, replica factors, estimator outputs. Mandatory for any number when the surface is cockpit-dense (builder inspector, drill scores)
- **Runtime note:** The shipped app may resolve Geist against the SF Pro / Segoe system stack. Stitch screens must still specify Geist + Geist Mono, never Inter, never a generic serif
- **Banned:** Inter, Roboto, Arial, Open Sans, Times, Georgia, Garamond, Palatino. No serif in this product. It is software, not a magazine

## 4. Component Stylings

* **Buttons:** 0.5rem radius. Primary is Forge Copper Pressed fill, white label, hover to Forge Copper, active `translateY(1px)` and `scale(0.98)`. Secondary is Whisper Border, transparent fill, Ink label. No outer glow. No custom cursor. Trailing icons sit in a 1.75rem circle, not naked beside the word. One primary per view.
* **Cards:** 0.75rem radius, 1px Whisper Border, no drop shadow on lists. Use a card only when the block is a destination (problem, chapter, incident). Library rows may be divide-y instead of a grid of equal tiles. Hover shifts the border to Forge Copper. Never three equal feature cards in a row.
* **Inputs (kit only):** `SearchField`, `SelectField`, `CheckField`, `TextField`, `AppButton`, `FieldRow`. Label above. Helper optional. Error below in Signal Red. Shell is 2.5rem tall, 0.75rem radius, 1px border. Focus ring is 2px Forge Copper at 30% opacity. Search may keep a native text input inside the shell so typing works. Selects are a button plus listbox. Checkboxes are a button with `role="checkbox"`. No raw `<select>`. No raw checkbox. Builder geometry controls stay inside studio chrome and do not use native OS widgets for choices.
* **Favicon / Brand mark (The Trace):** 32×32 viewBox. Ink Zinc rounded square (`rx=8`). One orthogonal Forge Copper polyline, stroke 4, square caps, path `M7 8h10v8h8v8`. This is a manhattan-routed wire. No letters. No boxes-icon. Use the same SVG in the navbar at 20px and as `app/icon.svg`.
* **Loaders:** Skeleton blocks matching the problem-card and chapter-row geometry. Shimmer via opacity on a transform, 1.2s loop. No circular spinners.
* **Empty states:** One sentence of what is missing, one primary action that creates it (“Browse problems”, “Start a mock”). No illustration mashups.
* **Error states:** Inline, under the control, Signal Red, one line. Invalid studio wires stay on the board, paint Signal Red, and explain in a tooltip. Do not block the drop.

## 5. Layout Principles

Grid first. Contain reading layouts at 1400px (72rem) centered with `1rem` page gutter. Library pages use a 12-column grid. Featured work is 2fr / 1fr or a 2-column zig-zag, never three equal cards. Counts and filters sit in a `FieldRow` above the list, left-aligned, wrapping on small screens.

Heroes are split or left-ragged. Copy occupies the first 7 columns. A board fragment or a single featured problem occupies the remaining 5. No centered H1 stack. No overlapping layers. No `h-screen`. Full-height marketing sections use `min-h-[100dvh]`.

The builder is the exception. It leaves the 1400px shell, hides the site header and footer, and fills the viewport. Inspector and palette are 18rem zinc columns. The canvas is Studio Void with a 18px dot grid.

Mobile below 768px collapses every multi-column layout to one column. No horizontal page scroll. Touch targets 44px. Headline inline images stack under the H1. Nav is a hamburger at every breakpoint, a positioned list under the trigger, never a full-screen overlay or drawer. Section gaps use `clamp(3rem, 8vw, 6rem)`.

## 6. Motion & Interaction

Spring feel via `cubic-bezier(0.16, 1, 0.3, 1)` at 280ms, or `{ stiffness: 100, damping: 20 }` if a motion library is present. Animate `transform` and `opacity` only.

Lists cascade `animation-delay: calc(var(--index) * 70ms)` on first paint. Hover on cards is a 1px border color shift, not a lift. Primary buttons press 1px on active.

Perpetual loops are allowed on dashboard status dots (2s opacity pulse) and on skeleton shimmer. They are forbidden on the builder. The builder also opts out of document smooth scrolling (`scroll-behavior: auto` when `.studio-root` is present). Everywhere else, the document scrolls smoothly.

Grain, if used, is a fixed `pointer-events: none` overlay at 3% opacity. Never on a scrolling container.

## 7. Anti-Patterns (Banned)

- No emojis anywhere
- No Inter, no generic serifs, no indigo / violet / neon accents (`#6366F1`, `#4F46E5`, glow shadows)
- No pure black `#000000` (Studio Void is the floor)
- No oversaturated accents (Forge Copper stays under 80% saturation)
- No gradient-filled headlines
- No custom mouse cursors
- No overlapping hero type and imagery
- No 3-column equal card rows
- No centered hero when variance is 7
- No filler UI (“Scroll to explore”, bouncing chevrons, “Swipe down”)
- No AI copy (“Elevate”, “Seamless”, “Unleash”, “Next-Gen”, “Master X”)
- No generic names (Acme, Nexus, John Doe)
- No fake round metrics (`99.99%`, `50%`)
- No Unsplash. Use `picsum.photos/seed/{slug}/800/600` or SVG
- No circular spinners
- No second accent color
- No native `<select>` or checkbox on product surfaces
- No smooth scrolling inside the builder
- No Kleppmann prose in Learn. Original notes only
