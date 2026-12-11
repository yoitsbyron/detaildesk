---
name: DetailDesk
description: A booking page and job tracker for mobile detailers.
colors:
  canvas: "#F7F8FA"
  surface: "#FFFFFF"
  line: "#E5E7EB"
  muted: "#6B7280"
  ink: "#111827"
  ink-2: "#4B5563"
  accent: "rgb(37 99 235)"
  accent-hover: "rgb(29 78 216)"
  accent-tint: "rgb(239 246 255)"
  ok: "#15803D"
  warn: "#B45309"
  bad: "#B91C1C"
typography:
  display:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "-0.025em"
  body-lg:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  figure:
    fontFamily: "Geist, system-ui, sans-serif"
    fontWeight: 700
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
rounded:
  field: "8px"
  card: "10px"
  pill: "9999px"
spacing:
  gutter: "20px"
  gutter-sm: "32px"
  section: "80px"
  section-lg: "112px"
  container: "72rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-primary-lg:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "0 24px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.canvas}"
  button-ghost:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.card}"
    padding: "0 16px"
    height: "40px"
  button-ghost-hover:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "44px"
  chip-neutral:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  option-selected:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
---

# Design System: DetailDesk

## Overview
**Creative North Star: "The Honest Work Order"**

DetailDesk looks like the paperwork of a detailer who has their act together: white sheets on a faint cool-gray table, black ink, hairline rules, figures that line up, and one blue stamp where the customer is meant to act. It is the category standard (the finish level of Jobber, Square Appointments and Stripe) and it earns trust through precision and real product screens rather than through atmosphere.

The system exists partly to refuse what the product shipped before: the dark navy shell, blue-to-indigo gradients, glows, glass and sparkle-logo AI template. Credibility comes from showing the actual booking page and the actual job screens, each labeled "Example" where the data is invented, never from decoration, testimonials or numbers that do not exist.

The accent is not DetailDesk's to own. On the customer booking page the three accent variables are overridden with the detailer's brand color, so every component must look right with any reasonably dark accent, and nothing but actions, links and selection may depend on it.

**Key Characteristics:**
- White surfaces on a faint cool-gray canvas, ink type, hairline borders.
- One accent, for the primary action, links and selected state only; it is themeable per detailer.
- One family (Geist) for everything; tabular figures for every price, time and count.
- Gentle 10px corners, soft ambient shadows used sparingly to lift product screens.
- Real product UI as the illustration, labeled honestly.

## Colors
A near-monochrome ink-on-white palette with a single themeable action color and three quiet status tones.

### Primary
- **Action Blue** (`rgb(37 99 235)`, #2563EB, `--accent`): primary buttons, links, focus rings, selected options and checkboxes, the Pro checkmarks. Hover deepens to **Pressed Blue** (`rgb(29 78 216)`, `--accent-hover`); selected backgrounds use **Blue Wash** (`rgb(239 246 255)`, `--accent-tint`). Defined as space-separated RGB channels in `src/index.css` so Tailwind alpha modifiers work and the booking page can swap in a detailer's color.

### Neutral
- **Ink** (#111827): headings, primary text, the phone-frame bezel, the founder band background, the emphasized pricing card border, the top rule on numbered steps.
- **Slate Ink** (#4B5563, `ink-2`): body copy and secondary text.
- **Muted** (#6B7280): captions, hints, sublabels, step numerals, footer text.
- **Hairline** (#E5E7EB, `line`): every border and divider.
- **Canvas** (#F7F8FA): page-band background and hover fill for neutral controls.
- **Surface** (#FFFFFF): cards, header, inputs, sheets.

### Status
- **Done Green** (#15803D, `ok`), **Heads-up Amber** (#B45309, `warn`), **Stop Red** (#B91C1C, `bad`): text color of status chips (on green-50/amber-50/red-50 fills with -200 borders) and input error text and borders. Never used as decoration.

### Deprecated (pending removal)
The legacy dark theme remains in `tailwind.config.js` only until every page migrates: `dark.base` #0f1117, `dark.surface` #1a1d2e, `dark.hover` #1e2235, `dark.border` rgba(255,255,255,0.08), and the `brand` 50 to 900 blue scale. `body` in `src/index.css` still applies `bg-[#0f1117] text-white`. These are not part of the system: new or rebuilt surfaces must not use them, and they are deleted once the dashboard, bookings, settings, public booking and estimate pages move over.

### Named Rules
**The One Blue Rule.** The accent marks what to press, what is a link and what is selected; nothing else. No accent headings, icon tiles, section fills or decorative strokes.

**The Borrowed Accent Rule.** Always reference the accent through `bg-accent`, `text-accent`, `border-accent`, `ring-accent` or `rgb(var(--accent))`, never a literal blue, so a detailer's color can replace it. The Wordmark is the one exception: DetailDesk's own mark stays #2563EB.

## Typography
**Display / Body / Label Font:** Geist (fallback system-ui, sans-serif), loaded from Google Fonts at weights 400 to 700. One family carries everything; hierarchy comes from size, weight and tight tracking, not from a second face. Body text renders antialiased.

### Hierarchy
- **Display** (700, 2.75rem on phones to 3.75rem from 640px, line-height 1.04, tracking -0.03em): the single hero headline.
- **Headline** (700, 1.875rem to 2.25rem, tracking -0.025em): section headings, max width about 42rem.
- **Title** (700, 1.5rem, tracking -0.025em): feature-row headings and page titles (`PageTitle`); 1.25rem semibold for step headings and 1.125rem semibold for card and sheet titles.
- **Body Large** (400, 1.125rem to 1.25rem, line-height 1.625): hero and feature-row supporting copy, held to about 28 to 36rem.
- **Body** (400, 1rem, line-height 1.625): default copy and list items.
- **Label** (500 to 600, 0.875rem; 13px inside dense booking UI): form labels, buttons, legends, card captions. 12px is the floor, used for sublabels only.
- **Figure** (700, tracking -0.025em, tabular numerals): prices and times shown big (2.25rem pricing, 1.875rem next-job time, 1.5rem live quote).

### Named Rules
**The Tabular Money Rule.** Every price, total, time and count uses tabular figures (`.tabular` or the `Money` component, which formats USD), so columns align and live-updating totals do not jitter.

## Layout
A centered container (max 72rem) with 20px side gutters on phones and 32px from 640px. Sections stack as full-bleed bands alternating Surface and Canvas, separated by hairline borders, with 80px vertical padding growing to 112px from 1024px. Breakpoints are Tailwind defaults (640, 768, 1024px).

The hero splits text and a 400px product column from 1024px (`1fr 400px`, 80px gap); below that, the product sits directly under the call to action. Feature rows are two equal columns from 768px with 64px gaps, alternating sides. Three-step sequences use a 3-column grid from 768px. Primary buttons go full width on phones and auto width from 640px. The header is sticky, 64px tall, on a 95% opaque Surface with a bottom hairline.

## Elevation & Depth
Mostly flat: structure comes from Canvas versus Surface bands and hairline borders. Shadows are soft, ink-tinted and offset downward only, and appear only where something is meant to read as a real object lifted off the page.

**Shadow Vocabulary:**
- **Button lift** (`0 1px 2px rgba(17,24,39,0.12)`): primary buttons only.
- **Product card** (`0 8px 24px -12px rgba(17,24,39,0.18)`): cards that show a product screen on marketing surfaces.
- **Device** (`0 24px 48px -12px rgba(17,24,39,0.25)`): the phone frame around the live booking demo.
- **Sheet** (Tailwind `shadow-xl`): the slide-over panel over an `ink/30` backdrop.

### Named Rules
**The Lift Means Real Rule.** A shadow says "this is a piece of the product." Plain content cards (pricing, lists) stay flat with a hairline border.

## Shapes
Gentle, consistent corners: 10px (`card`) on cards, buttons and nav links; 8px (`field`) on inputs, segmented options and service rows; full pills only for chips; 2.25rem on the phone frame, whose 10px Ink bezel is the one heavy border in the system. Everything else is a 1px Hairline. Emphasis uses Ink instead of color: the Pro pricing card swaps its border to Ink, and numbered steps sit under a 2px Ink top rule. Icons are Lucide line icons at 15 to 18px, in the text color, never in tinted tiles.

## Components
All shared primitives live in `src/components/ui/index.jsx`; rebuilt pages import them instead of styling raw elements.

### Buttons
Solid, compact, unmistakable. 10px corners, semibold label, optional trailing icon with an 8px gap. Sizes: sm 32px tall (12px padding, 14px text), md 40px (16px, 14px text), lg 48px (24px, 16px text).
- **Primary:** Action Blue fill, white text, button-lift shadow; hover to Pressed Blue.
- **Secondary:** Surface fill, Ink text, Hairline border; hover to Canvas.
- **Ghost:** no fill, Slate Ink text; hover to Canvas fill and Ink text.
- **Focus:** 2px accent ring with 2px offset on `:focus-visible`. **Disabled:** 50% opacity, not-allowed cursor. `as` lets a router Link or anchor wear the styles.

### Cards
Surface fill, 1px Hairline, 10px corners, 24 to 28px padding. Flat by default; product-card shadow only when showing product UI.

### Inputs
44px tall, 8px corners, Surface fill, 16px Ink text (prevents iOS zoom), Muted placeholder. Label above in 14px medium Ink; hint or error below in 14px. Focus: border to accent plus a 2px accent ring at 30% alpha. Error: Stop Red border and message, `aria-invalid` set.

### Chips
Small pills (12px medium, 2px by 10px padding, 1px border). Tones: neutral (Canvas, Slate Ink, Hairline), ok, warn, bad. Used for status ("Confirmed") and for factual labels ("Example", "Pro"), never decoration.

### Selectable Options
Bordered rows or a two-column segmented grid at 8px corners and 13 to 14px text. Unselected: Hairline border on Surface, hover border Ink at 20%. Selected: accent border and Blue Wash fill, with `aria-pressed`. Multi-select rows carry a 20px checkbox that fills with the accent and a white check.

### Navigation
Sticky 64px header: Wordmark left; Pricing text link, ghost "Log in" and primary "Get started" right (the primary hides below 640px).

### Sheet
Right-side slide-over, full width on phones and max 28rem from there; title bar and optional footer divided by Hairlines; closes on Escape or backdrop tap.

### Signature: Live Booking Demo
A working copy of the customer booking page's quote step inside an Ink-bezeled phone frame (360px max width, device shadow): detailer header, service rows, vehicle and condition segmented grids, and a Canvas footer whose total uses the same quote math as the server and re-enters with a fade-up on change. Always labeled "Example booking page."

### Wordmark
A 7px-rounded #2563EB square with a white D, followed by "DetailDesk" in bold at 64% of the mark size.

## Do's and Don'ts

### Do:
- **Do** set every action, link and selected state in the accent via the CSS variables, so the booking page can take the detailer's color.
- **Do** put prices, times and totals in tabular figures through `Money` or `.tabular`.
- **Do** use Hairline (#E5E7EB) borders and Canvas (#F7F8FA) bands to build structure before reaching for a shadow.
- **Do** show real product UI and label invented data "Example".
- **Do** build from `src/components/ui` (Button, Card, Chip, Input, Sheet, PageTitle, Money) on rebuilt pages.
- **Do** keep body text at 16px or larger on phones and every text color at WCAG AA against its background.

### Don't:
- **Don't** use gradients, glows, glassmorphism, or colored icon tiles.
- **Don't** use the accent for headings, decorative fills or icons that are not actions.
- **Don't** write a literal blue hex in components (the Wordmark excepted).
- **Don't** use the deprecated `dark.*` or `brand.*` Tailwind colors or #0f1117 on any new or rebuilt surface.
- **Don't** add a second typeface or a system display face.
- **Don't** add testimonials, review stars, user counts or trial claims; none exist.
