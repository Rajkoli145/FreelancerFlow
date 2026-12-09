# Pulseboard — visual specification

Exact design of the marketing site in this repo. Every value below is copied
from the source files, with the file named next to it. Use it to rebuild the
same look, or to review a rebuild for fidelity.

Source of truth: `src/styles.css` (tokens), `src/components/*` (components),
`src/sections/*` (landing sections), `src/pages/*` (inner pages).

---

## 1. Overall look

A calm product-analytics site. A pale painted sky opens the page; the hero is
a painted meadow with a live product workspace standing in the grass, and the
near hills pass in front of it. White cards with a hairline sit on a warm
off-white paper background. Near-black type, one lime accent for primary
actions, a deep leaf green for accent text. All copy is sentence case, never
all caps. Rounded shapes are squircles, not circles; circles opt out with
the `.round` class.

---

## 2. Color

Values from the `@theme` block in `src/styles.css`.

### Canvas

| Token | Hex | Use |
|---|---|---|
| `sky` | `#b8d5ec` | Hero sky, page theme color (`meta theme-color`) |
| `haze` | `#dfe8ee` | Pale blue wash |
| `paper` | `#f5f7f2` | Page background |
| `card` | `#ffffff` | Cards, buttons on light |
| `wash` | `#f4f5f3` | Nested surfaces, hover fills |
| `wash-2` | `#eceeea` | Chips, skeleton base, pressed fills |
| `line` | `#e3e6e0` | Default hairline border |
| `line-strong` | `#cfd4cc` | Outline button ring, stronger dividers |

### Text

| Token | Hex | Use |
|---|---|---|
| `ink` | `#121511` | Headings, strong labels |
| `body` | `#2f3530` | Body text |
| `muted` | `#586159` | Secondary text, ledes inside cards |
| `faint` | `#636c64` | Captions, breadcrumb, legal |
| `on-dark` | `#f7f8f5` | Text on the dark night surface |

### Accent

| Token | Hex | Use |
|---|---|---|
| `lime` | `#9fe270` | Primary button fill, eyebrow dot, highlight tags |
| `lime-hover` | `#8fd85d` | Primary hover |
| `lime-press` | `#7fcb4c` | Primary pressed |
| `lime-soft` | `#e6f8d8` | Soft lime fill (check circles, dot ring) |
| `leaf` | `#3b7a1a` | Accent text, focus outline, links |
| `leaf-deep` | `#2a5a12` | Accent text hover |
| `night` | `#141714` | Dark bands, popular plan card, dark button |
| `night-hover` | `#2a2e2a` | Dark button hover |

### Data colors

`data-1` `#8fd85d`, `data-2` `#3b7a1a`, `data-3` `#6fa8d6`,
`data-4` `#e5a33a`, `data-5` `#d9654c`.

### Status

| Token | Hex | Soft | Use |
|---|---|---|---|
| `ok` | `#24722f` | `#e3f5e4` | Healthy, live dot |
| `warn` | `#9a6200` | `#fdf1d9` | Warnings |
| `bad` | `#b23224` | `#fbe5e1` | Churn numbers, errors |

Lime is never used for text. Text colors pass WCAG AA; `faint` was darkened to
`#636c64` on purpose.

---

## 3. Type

### Families (`src/styles.css`)

- Sans / body: **Inter**, fallback `ui-sans-serif, system-ui, -apple-system,
  'Segoe UI', sans-serif`.
- Display / headings: **Plus Jakarta Sans**, fallback Inter and system, weight
  500–800.
- Mono: **JetBrains Mono**, `ui-monospace, 'SF Mono', Menlo, monospace`.

Loaded from Google Fonts in `index.html`: Inter 400/500/600, Plus Jakarta Sans
500/600/700/800, JetBrains Mono 400/500. Body sets
`font-feature-settings: 'cv11', 'ss01'` and antialiasing.

### Sizes (real classes)

| Role | Size | Weight | Line height | Tracking | File |
|---|---|---|---|---|---|
| Hero H1 | 40px → 48px (sm) → 56px (lg) | 700 display | 1.02 → 0.99 (sm) | −0.04em → −0.036em | `Hero.tsx` |
| Page H1 | 40px, 56px sm | 700 display | 1.02 | −0.04em | `SectionHeading.tsx` |
| Section H2 | 32px, 44px sm | 700 display | 1.06 | −0.04em | `SectionHeading.tsx` |
| CTA H2 | 34px, 50px sm | 700 display | 1.04 | −0.045em | `Cta.tsx` |
| Testimonial quote | 24px, 30px sm | 600 display | 1.3 | −0.025em | `Testimonial.tsx` |
| Card title | 19px | 700 display | — | −0.025em | `Pillars.tsx` |
| Step title | 18px | 700 display | — | −0.02em | `Metrics.tsx` |
| Plan name | 18px | 700 display | — | −0.02em | `PlanCard.tsx` |
| Plan price | 44px | 700 display | — | −0.05em | `PlanCard.tsx` |
| Stat number (dark band) | 36px, 48px sm | 700 display | — | −0.045em | `Metrics.tsx` |
| Stat number (testimonial) | 30px | 700 display | — | −0.04em | `Testimonial.tsx` |
| Hero lede | 15px, 14.5px sm | 400 | 1.5 | — | `Hero.tsx` |
| Section lede | 16px, 17px sm | 400 | relaxed (1.625) | — | `SectionHeading.tsx` |
| Body in cards | 15px | 400 | relaxed | — | `Pillars.tsx` |
| Eyebrow | 13px | 600 display | — | −0.005em | `Badge.tsx` |
| Nav link / small button | 13.5px | 500 | — | — | `Nav.tsx` |
| Footer text | 14.5px | 400 | relaxed | — | `Footer.tsx` |
| Footer legal | 13.5px | 400 | — | — | `Footer.tsx` |
| Mock UI base | 13px, labels 11.5px, nav 12.5px | — | — | — | `AppMock.tsx` |

Headings use `text-wrap: balance` (`.text-balance`).

---

## 4. Spacing

Tailwind's 4px base. Values used across the site:

`2.5` 10px · `3` 12px · `3.5` 14px · `4` 16px · `5` 20px · `6` 24px ·
`7` 28px · `8` 32px · `10` 40px · `12` 48px · `14` 56px · `16` 64px ·
`20` 80px · `24` 96px · `32` 128px.

- Component gap in the hero copy: 10px between buttons; 16px between H1 and
  lede; 24px from lede to buttons.
- Grid gap between cards: 20px (`gap-5`).
- Section heading to content: 56px (`mt-14`).
- Vertical rhythm of landing sections: `py-24` (96px), `sm:py-32` (128px).
  Sections that follow another use `pb-24 sm:pb-32` only.
- Container gutters: 20px on phones, 32px from `sm` up.
- Nav height: 64px (`h-16`); `scroll-padding-top: 88px`.

---

## 5. Radii, borders, shadows

Radii (`styles.css` + use):

- `--radius-pill` 999px — buttons, nav pills, badges `lg`, chips.
- `--radius-control` 12px — form fields.
- `--radius-card` 22px — cards and plan cards.
- `--radius-card-sm` 16px — small stat tiles.
- `--radius-frame` 18px — product mock frame (overridden to 14px in the
  hero wrapper); inner mock controls 14px, 10px fields, 9px sidebar items,
  8px logo tile, 7px small badges, 6px tags.
- Large feature panels use `rounded-[28px]`: dark metrics band, testimonial
  figure, CTA panel.
- Hero product frame uses `rounded-[14px]`.

Borders: 1px `line` for cards and dividers; `line-strong` as a 1px inset ring
for outline buttons and badges.

Shadows (exact):

- `--shadow-card`: `0 1px 2px rgb(18 21 17 / 0.04), 0 6px 24px -12px rgb(18 21 17 / 0.12)`
- `--shadow-raised`: `0 2px 4px rgb(18 21 17 / 0.04), 0 18px 48px -18px rgb(18 21 17 / 0.22)`
- `--shadow-mock`: `0 30px 80px -30px rgb(22 46 40 / 0.45), 0 2px 6px rgb(22 46 40 / 0.08)`
- `--shadow-pop`: `0 12px 32px -8px rgb(18 21 17 / 0.22), 0 0 0 1px rgb(18 21 17 / 0.06)`
- Primary button also carries `inset 0 -1px 0 rgb(0 0 0 / 0.08), 0 1px 2px rgb(59 122 26 / 0.25)`.
- Dark button: `0 1px 2px rgb(0 0 0 / 0.2)`.
- Hero frame gets a `ring-1 ring-black/5` on top of `shadow-mock`.
- Scrolled nav gets `0 1px 0 var(--color-line)`.

---

## 6. Motion

Tokens in `styles.css`:

- `--ease-brand`: `cubic-bezier(0.22, 1, 0.36, 1)` — the default for
  entrance and color changes.
- `--ease-soft`: `cubic-bezier(0.33, 1, 0.68, 1)`.
- `pulse-dot` 2.4s: box-shadow ring 0 → 8px, green fading out.
- `shimmer` 1.4s linear: skeleton background 200% → −200%.
- `drift` 18s ease-in-out alternate: translateX −2% → 2%.
- `spin` 0.8s linear.

Behavior:

- Hero H1 fades and rises 16px over 0.8s; lede 12px with 0.1s delay;
  buttons 10px with 0.18s delay; product mock 60px rise over 1.1s after 0.25s.
- Scroll `Reveal` (all sections): opacity 0→1, y 18→0, 0.7s, optional delay,
  once, viewport margin `0px 0px -10% 0px`; siblings stagger 0.08s.
- Hero parallax: the mock sinks up to 90px as the section scrolls out.
- Buttons scale to 0.97 on press; arrow icons shift 2px on hover.
- With `prefers-reduced-motion: reduce`, animations and transitions are cut to
  0.001ms, and the hero parallax and signal feed stop.

---

## 7. Base rules

- All elements: `corner-shape: squircle`; `.round` elements are circles.
- Body: `paper` background, `body` text, Inter.
- Selection: lime background, ink text.
- Focus-visible: 2px solid `leaf`, 2px offset.
- Disabled controls: `opacity 0.45` (buttons), `0.4` (icon buttons).
- No drop caps, no gradients on text, no glassmorphism except the scrolled
  nav (`white/75` + `backdrop-blur-xl` + `saturate-150`) and the white
  overlay buttons on photos.

---

## 8. Layout system

- `Container`: `max-width: 1140px` (1076px of content), `mx-auto`, 20px
  gutters, 32px from `sm`. Wide variant 1240px.
- Hero copy column: `max-w-[1140px]`, centered text.
- Section heading: centered block `max-w-[660px]`, left block `max-w-[620px]`,
  16px gap between eyebrow, heading and lede.
- Landing grids: 3 equal columns from `md` (pillars, pricing), 2 columns for
  the stats inside the testimonial below `lg`.
- Mobile: everything stacks single column; nav links move to a side sheet.

---

## 9. Components

### Button (`components/Button.tsx`)

Pill, `rounded-full`, display font 600, tracking −0.01em, inline-flex,
gap 8px, transition 200ms `--ease-brand`, active `scale(0.97)`.

Sizes: `sm` h 40px px 16px text 13px (sm: h 32px px 14px); `md` h 44px px
20px text 14px (sm: h 40px); `lg` h 48px px 24px text 15px.

Variants:
- `lime` (primary): `#9fe270` fill, ink text, inset bottom highlight;
  hover `#8fd85d`, pressed `#7fcb4c`.
- `dark`: `#141714` fill, `#f7f8f5` text; hover `#2a2e2a`, pressed black.
- `outline`: white fill, ink text, 1px inset `line-strong` ring; hover `wash`.
- `white`: `white/90` with blur, for photos.
- `ghost`: transparent, hover ink at 5%.

Optional trailing arrow (Lucide `ArrowRight`, 1.05em). Loading state keeps
the width and centers a spinning `LoaderCircle`. One lime button per view.

`IconButton`: square 40px (36px from sm), pill, 18px icon; tones plain, lime,
dark.

### Badge and Eyebrow (`components/Badge.tsx`)

Badge `sm`: 24px high, radius 7px, 12px text, padding 8px. Badge `lg`: pill,
36px high, 13.5px text, padding 16px. Tones: lime, neutral (`wash-2`), dark,
ok, warn, bad, outline (white + `line-strong` ring). Optional 6px dot.

Eyebrow: 13px display 600 `leaf` text with an 8px lime dot that has a 2px
`lime-soft` ring, 8px gap.

### Card

White, 1px `line`, 22px radius, `shadow-card`, padding 24px (lg 32/40px,
sm 16px). Tone `wash` (transparent border, `wash` fill) and `dark` (night
surface) exist for nesting.

### Header / Nav (`sections/Nav.tsx`)

Fixed, full width, `z-50`, 64px tall, inner grid `1fr auto 1fr` (brand, links,
actions) in the 1140px container. Transparent over the sky. After 12px of
scroll it gets `white/75`, `backdrop-blur-xl`, `saturate-150` and a hairline.
Links: 13.5px/500 ink, 36px pill, hover `white/50`, current page `white/60`.
Right: "Log in" text link, lime "Get started" (sm), and a 44px round white
menu button below `md` that opens a sheet with 22px display links.

### Form fields

48px (mobile) / 40px height, 12px radius, white fill, `line` border, ink text,
placeholder `faint`, focus ring `leaf`. Labels 13.5px/500 ink. Errors use
`bad` text and `#fbe5e1` fill.

### Product mock (`components/AppMock.tsx`)

A 1200×720 workspace, 18px radius, white, text 13px, scaled to fit by
`ScaledFrame` (inert below 640px). Left sidebar 176px, `#f7f8f6` fill with a
right hairline, logo tile 28px lime with "PB", 11px section labels, 32px nav
items with 14px icons. Main area padding 36px × 20px. Content: breadcrumb
11.5px, search field 236×36px radius 10px, title 26px display bold (−0.035em),
segmented platform switch, filter menus, removable chips, 2-column account
cards (radius 14px, `#fafbf9` fill, 16px padding), sparklines, and a dark
funnel side panel.

---

## 10. Landing page, section by section

Order (`pages/Home.tsx`): Hero → Pillars → Metrics (proof + steps) →
Testimonial → Pricing → FAQ → CTA → Footer, with Nav fixed above.

### 10.1 Hero (`sections/Hero.tsx`)

- Section: `sky` background, overflow hidden, container-type inline-size,
  parallax on scroll.
- Copy block: centered, 112px top padding (118px from `sm`), max 1140px.
- H1: two lines ("The fastest tool to see" / "where you're losing
  customers"), balanced, ink.
- Lede: max 480px, `#1d221c`, 15px/1.5.
- Buttons: lime "Start for free" with arrow, dark "Talk to us", 10px gap,
  24px above.
- Stage: 48px below the copy. Height = ridge + 262px.
  - `--mock-w`: `min(842px, 100cqw - 40px)`.
  - `--scene-w`: `max(100cqw, 1100px)`.
  - `--ridge`: `max(var(--mock-w) * 0.31, 150px)`.
  - Full painted meadow `hero.webp` behind, centered, width `--scene-w`,
    top at `ridge − scene × 0.3984` (ridge line at 612/1536 of the painting).
  - Soft sky gradient over the painting: `#b8d5ec → rgb(214 230 240 / 0.5)
    at 22% → rgb(240 238 228 / 0.16) at 75% → transparent`.
  - Product mock: `--mock-w` wide, 14px radius, `shadow-mock` + black/5 ring,
    `z-10`.
  - Foreground hills `hero-front.webp` (same pixels, sky transparent) at
    `z-20`, same size and position, so the near grass covers the bottom of
    the mock.
  - Bottom grass gradient 260px: `rgb(26 48 10 / 0.55) → 0.18 at 55% →
    transparent`.
  - Logo row at the bottom of the grass (`z-30`, 40px bottom padding, 48px
    from `sm`): 13px white/medium "Used by product teams at" with a soft
    text shadow, then five wordmarks in white, 24–25px, mixed styles
    (italic serif, light, extrabold, medium, semibold), 40–56px gaps.

### 10.2 Pillars (`sections/Pillars.tsx`)

- 96/128px vertical padding. Centered heading: eyebrow "What you get",
  H2 "Signals, not another wall of charts", lede max 660px.
- 56px below: 3 cards, 20px gaps, equal height.
- Card: white, hairline, 22px radius, `shadow-card`, overflow hidden.
  - Visual band 236px tall, `linear-gradient(180deg, #f2f6ee, #fbfcfa)`,
    20px × 24px padding, holding one real chart: compact funnel, retention
    grid, or signal feed.
  - Body: 24px padding, top hairline, 19px display title, 15px muted text,
    then a 14px display 600 `leaf` "Learn more" link with a 16px
    `ArrowUpRight` that moves up-right on hover.
- Cards fade-rise in with 0.08s stagger.

### 10.3 Metrics band and steps (`sections/Metrics.tsx`)

- Dark band: `night` surface, 28px radius, 24px × 40px padding (48 × 56
  from `sm`), `on-dark` text. Four stats in a 2-column grid (4 from `lg`),
  24px column gap, 40px row gap. Each stat: 36/48px display bold lime number
  with count-up, 14px white/75 label below.
  Values: 3.2B events a day, 12 min to first funnel, 41% less churn, 99.98%
  uptime.
- 96/128px below: 2-column split `0.9fr / 1.1fr`, 48px gap (80px from `lg`).
  - Left: left-aligned heading, eyebrow "How it works", title "From one
    snippet to your first signal", lede max 620px.
  - Right: ordered list of three step cards, 16px gaps. Each: white card,
    hairline, 22px radius, `shadow-card`, 24px padding, 20px gap; 15px
    display bold `leaf` number on the left, 18px title, 15px muted body.

### 10.4 Testimonial (`sections/Testimonial.tsx`)

- Figure panel: 28px radius, hairline, padding 32px (48px from `sm`),
  background `linear-gradient(135deg, #eef6e6, #f7f9f4 55%, #e9f1f5)`,
  grid `1.4fr / 0.6fr` from `lg`, bottom-aligned.
- Left: 32×24px leaf quote mark (SVG), 24/30px display 600 quote, then a
  44px avatar with name (15px display 600) and role (14px muted).
- Right: 2 stat tiles (1 column from `lg`), 16px gaps; white, 16px radius,
  `shadow-card`, 20px padding; 30px display bold value over a 14px muted
  label. Values: "2 weeks" earlier warning, "−27%" logo churn.
- 64px below: centered "Connects to what you already run" (15px display 600)
  and a wrapped row of 12 outline badges (pill, 36px, 13.5px), 8px gaps,
  max 760px: JavaScript, React, iOS, Android, Segment, Snowflake, BigQuery,
  Postgres, Stripe, HubSpot, Slack, Webhooks.

### 10.5 Pricing (`sections/PricingTeaser.tsx`)

- Centered heading: eyebrow "Pricing", H2 "Pay for events, not for seats",
  lede max 660px. 56px below: 3 plan cards, 20px gaps, equal height.
- Plan card: 22px radius, 28px padding, vertical flex, full height.
  - Free and Scale: white, hairline, `shadow-card`.
  - Growth (popular): `night` background, `shadow-raised`, white text, lime
    "Most teams pick this" badge.
  - Name 18px display bold, blurb 14.5px, price 44px display bold with a
    14px unit, full-width button (lime with arrow on popular, outline
    otherwise), features 14.5px with a 20px round check circle: lime fill +
    ink check on popular, `lime-soft` fill + leaf check otherwise.
  - Prices: Free $0 forever; Growth $149/mo; Scale $690/mo (yearly = 10×
    monthly ÷ 12).
- 32px below: centered 14.5px note with a `leaf` underlined "Compare every
  plan" link.

### 10.6 FAQ (`sections/Faq.tsx`)

- Two columns `0.8fr / 1.2fr`, 40px gap (64px from `lg`).
- Left: left-aligned heading, eyebrow "FAQ", H2 "Questions, answered",
  lede "Something else on your mind? Talk to us." with a leaf link.
- Right: accordion, 5 items, hairline dividers, 18–20px display questions,
  15px muted answers, plus/minus icon, one open at a time, keyboard operable.

### 10.7 Closing CTA (`sections/Cta.tsx`)

- Panel: 28px radius, overflow hidden, centered, 24px × 48px horizontal
  padding, 64px top (80px from `sm`) and 224px bottom (288px from `sm`).
- Background: `meadow-path.webp` cover, object position center 70%.
- Overlay: `linear-gradient(to bottom, rgb(250 246 236 / 0.82),
  rgb(250 246 236 / 0.5) 40%, transparent 70%)` so the top text stays
  readable and the grass shows at the bottom.
- H2: max 620px, 34/50px, ink. Lede: max 480px, 16px, `#262b25`.
- Buttons: lime "Start for free" with arrow, dark "Talk to us", 10px gap,
  28px above.

### 10.8 Footer (`sections/Footer.tsx`)

- Top hairline, `paper` background, 64px top / 40px bottom padding.
- Grid: `1.3fr` brand column + three `0.7fr` link columns, 48px gaps.
- Brand: logo mark, 14.5px muted blurb max 340px, then a subscribe field
  ("Product updates, once a month").
- Columns: Product, Developers, Company; 14px display 600 headings, 14.5px
  muted links, 40px minimum row height, hover to ink.
- Bottom bar: top hairline, 56px above, 24px padding; 13.5px `faint` legal
  "© 2026 Pulseboard. Demo content." and the email link, split left/right
  from `sm`.

---

## 11. Inner pages (same system)

- `PageHeader`: eyebrow, 40/56px H1, lede, optional action, 96px top padding
  so the fixed nav does not cover it.
- Features: alternating text + live demo panels, 28px radius panels.
- Pricing: same plan cards, monthly/yearly segmented control, cost
  calculator, comparison table with sticky header, FAQ.
- Docs: 240px sidebar, article column max 720px, on-this-page rail,
  copyable code blocks on `night` with `wash` inline code.
- Changelog: timeline with a vertical hairline, version badges, tag filter.
- Status: skeleton, error notice with retry, 90 uptime bars in `ok`/`bad`.
- Auth: centered 420px card on `paper`, 22px radius, `shadow-card`.
- 404: centered display H1, short lede, two buttons.
- `/styleguide`: every token and component in every state, including
  `data-force` pins for hover, focus and pressed.

---

## 12. Prompt to rebuild this visual

Copy the block below into an AI website builder. Change the brand only if you
want different copy.

```text
Build a marketing site for "Pulseboard", a product analytics SaaS. The look
is a calm painted-meadow site with a live product UI in the hero. Do not use
a generic SaaS gradient template.

FOUNDATION
- Page background #f5f7f2, text #2f3530, headings #121511, secondary text
  #586159, captions #636c64, hairlines #e3e6e0, strong lines #cfd4cc.
- Accent: one lime #9fe270 for primary buttons, highlights and the eyebrow
  dot; deep leaf green #3b7a1a for accent text, links and focus rings; near
  black #141714 for dark bands and secondary buttons. Lime is never text.
- Fonts: Inter for body (400/500/600), Plus Jakarta Sans for headings
  (700, tight tracking −0.02em to −0.05em), JetBrains Mono for code.
- Radii: 999px pills, 22px cards, 16px small tiles, 28px feature panels,
  14px product frame, 12px inputs. All rounded corners are squircles
  (corner-shape: squircle), circles only on avatars, dots and icon buttons.
- Shadows: cards 0 6px 24px −12px rgb(18 21 17 / .12) plus a 1px hairline;
  hero product 0 30px 80px −30px rgb(22 46 40 / .45).
- Container max-width 1140px with 20px gutters (32px from 640px). Landing
  sections use 96px vertical padding, 128px from 640px. Cards sit in 3
  columns with 20px gaps. Headings are balanced, sentence case, never caps.

NAV: fixed 64px bar, transparent over the sky, inner max 1140px; after 12px
of scroll it becomes white/75 with a blur and a hairline. Brand left, five
13.5px pill links centered, "Log in" plus a small lime pill "Get started"
right. Below 768px the links go into a side sheet.

HERO: full-width painted sky (#b8d5ec) with a painted green meadow. Centered
copy at 112px top: 56px bold display headline on two lines, 15px lede max
480px, then a lime pill button with an arrow and a near-black pill button.
48px below, place a 1200×720 product workspace UI (light sidebar, "Accounts
at risk" heading, filter chips, two-column account cards with sparklines,
charts), scaled to about 842px wide with a 14px radius and a deep green
shadow. The painting is two layers: the full meadow behind the UI, and the
same image with a transparent sky in front, so the near hills cover the
bottom third of the UI. Add a 260px dark-green gradient at the bottom and a
row of five white customer wordmarks on the grass with the label "Used by
product teams at".

Then, in this order:
1. Three feature cards: eyebrow "What you get", 44px headline "Signals, not
   another wall of charts", short lede. Each card has a 236px pale green
   visual band with a real chart (funnel bars, retention grid, signal feed
   rows), then a 19px title, 15px body and a leaf "Learn more" link with a
   small arrow.
2. A near-black 28px-radius band with four lime 48px numbers and white
   labels: 3.2B events a day, 12 min to first funnel, 41% less churn, 99.98%
   uptime. Below it, a two-column block: left heading "How it works / From
   one snippet to your first signal"; right three white step cards with
   numbered leaf labels 01–03.
3. A testimonial on a soft green-to-blue diagonal panel (28px radius, #eef6e6
   to #f7f9f4 to #e9f1f5) with a large quote mark, a 30px quote, avatar and
   role, plus two white stat tiles ("2 weeks", "−27%"). Under it, centered
   13.5px outline pills for 12 integrations.
4. Three pricing cards, 28px padding: Free $0, Growth $149 (dark card with a
   lime badge "Most teams pick this" and a lime button), Scale $690. Check
   list with small round lime check icons.
5. FAQ: left heading, right 5-row accordion with hairline dividers.
6. Closing panel with a painted meadow path photo: cream gradient fading
   from the top, centered 50px headline "Stop guessing why customers leave",
   lede and the same two buttons, lots of grass visible below.
7. Footer on paper: brand, blurb, email subscribe, three link columns,
   hairline bottom bar.

MOTION: headings and cards fade up 18px over 0.7s with a cubic-bezier
(0.22, 1, 0.36, 1) ease and 0.08s stagger, once, on scroll. Hero elements
rise in sequence; the product UI rises 60px over 1.1s. Buttons scale to 0.97
on press. Respect prefers-reduced-motion and stop all of it.

ACCESSIBILITY: 2px leaf focus rings with 2px offset, AA text contrast, real
semantic headings, keyboard-operable menus, sheet and accordion.
```
