# Stackpost — Design Anatomy (Substack-inspired, fictional brand)

Studied from Substack web anatomy (from memory of its public layout patterns);
all names, logos, data fictional. No copied assets.

## Layout anatomy
- **Top bar (56px):** left = wordmark + publication name (serif), center = nav
  links (Home / Inbox / Discover / Saved), right = search icon, "New post"
  button (authors), avatar menu. Bottom hairline border.
- **Publication header:** centered serif publication name (28–32px), tagline
  in muted sans, subscribe button (accent orange-family → we use a fictional
  warm amber token), avatar row of recent subscribers, tab row
  (Home / Archive / About / Podcast / Series) with underline active state.
- **Post list rows:** title serif 20px, subtitle muted, byline row
  (avatar 24px, name, date, read time), excerpt 2 lines, right thumbnail
  120×90 rounded on desktop. Hairline dividers, 20px vertical padding.
- **Reader view:** max-width 680px centered column; serif title 36px,
  subtitle 20px muted serif, byline card, body serif 19px/1.6, paywall box
  centered with lock icon + subscribe CTA, like/comment/share action bar
  sticky-ish under byline, comments below.
- **Dashboard:** left rail (publications list), main panel with stat cards
  (Subscribers / MRR / Views / Open rate), posts table, SVG analytics chart.
- **Editor:** centered 680px, title input borderless serif 32px, subtitle
  20px, textarea body, toolbar row (Free/Paid toggle, section select, tags,
  schedule), Publish button top-right.

## Typography
- Serif display/body: Georgia, "Times New Roman", serif stack (system serif,
  Substack-like reading feel). Sans UI: system-ui stack for chrome/labels.
- Scale: 12 micro-labels uppercase, 13/14 UI, 16 body UI, 19–20 post body,
  24 section heads, 32–36 titles. Weights 400/500/600/700.

## Color (light, warm paper — Substack is light-native)
- bg-app #fffdf9-ish warm paper via token; panel #ffffff; hover #f7f3ec;
  text primary #1a1a1a; secondary #555; muted #8a8578; border #e8e2d6;
  accent warm orange #ff6719-family token (fictional brand "Stackpost"
  uses amber #e8590c-ish) — encoded as CSS vars, components use tokens only.
- Separation by hairline borders + lightness steps, minimal shadows
  (menus/modals only).

## Density & spacing
- 4px base scale: 4/8/12/16/20/24/32/40. Comfortable rows (post rows ~120px),
  dashboard table rows 44px. Touch targets ≥40px on mobile.

## Icons
Inline SVG, 24px grid, 1.8px stroke, rounded caps, currentColor. Sizes
16 inline / 20 nav / 24 header. No emoji as UI icons.

## Radius/shadow
Inputs/buttons 6px, cards 8px, pills full, modals 12px. Shadows only on
menus/modals/toasts.

## Responsive
- ≥1024: full top bar + centered column + side rails where applicable.
- 768–1023: condensed nav labels, thumbnails smaller.
- <768: single column, bottom padding, tabs scroll horizontally, 40px targets.
