---
name: Plumiks
description: Job, claim and signed-parte management for trade businesses, worn as the business's own van livery.
colors:
  carroceria: "#0e5a4a"
  carroceria-deep: "#0a4238"
  carroceria-darkest: "#08332c"
  carroceria-mid: "#146853"
  carroceria-bright: "#217a63"
  carroceria-mist: "#abd4c6"
  carroceria-pale: "#d5eae2"
  carroceria-wash: "#eef6f3"
  franja: "#f2a900"
  franja-oscura: "#d99700"
  franja-suave: "#fff1cc"
  tinta: "#13201c"
  tinta-soft: "#1b2421"
  ground: "#f3f5f2"
  surface: "#ffffff"
  fill-muted: "#e8ece8"
  line: "#d9ded9"
  line-strong: "#c2c9c4"
  text-faint: "#8f9a95"
  text-meta: "#646f6a"
  text-secondary: "#525e59"
  text-label: "#28322f"
  urgente: "#e7000b"
  alta-bg: "#ffe2e2"
  alta-text: "#9f0712"
  pendiente-bg: "#ffedd4"
  pendiente-text: "#9f2d00"
  en-curso-text: "#7b3306"
typography:
  display:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "0.01em"
    fontVariation: "\"wdth\" 118"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "0.01em"
    fontVariation: "\"wdth\" 118"
  headline-mobile:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "0.01em"
    fontVariation: "\"wdth\" 118"
  title-plate:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: "0.01em"
    fontVariation: "\"wdth\" 118"
  title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.4
  cifra:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.5
    fontFeature: "\"tnum\""
    fontVariation: "\"wdth\" 112"
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  body-sm:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  pill:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.025em"
rounded:
  pill: "4px"
  md: "6px"
  xl: "8px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "40px"
  page-max: "72rem"
  stripe: "8px"
components:
  button-primary:
    backgroundColor: "{colors.franja}"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.franja-oscura}"
    textColor: "{colors.tinta}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta-soft}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.ground}"
  button-body:
    backgroundColor: "{colors.carroceria}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "12px 12px"
  button-body-hover:
    backgroundColor: "{colors.carroceria-deep}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta-soft}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  header:
    backgroundColor: "{colors.carroceria}"
    textColor: "{colors.surface}"
    width: "100%"
  nav-tab:
    backgroundColor: "{colors.carroceria}"
    textColor: "{colors.carroceria-pale}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  nav-tab-active:
    backgroundColor: "{colors.carroceria-deep}"
    textColor: "{colors.surface}"
  filter-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-label}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  filter-chip-active:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.surface}"
  pill:
    typography: "{typography.pill}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "20px"
  job-row:
    backgroundColor: "{colors.surface}"
    padding: "14px 16px"
  job-row-hover:
    backgroundColor: "{colors.carroceria-wash}"
  next-job-plate:
    backgroundColor: "{colors.carroceria}"
    textColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "20px"
---

# Design System: Plumiks

## Overview

**Creative North Star: "The Van Door"**

Plumiks wears the trade's own livery. The app shell is the side of the business's van: a committed body green field with the business name signwritten across it in wide, heavy capitals, and an amber stripe running beneath. Everything below the stripe is the working ground, a pale green-tinted grey where flat white lists and cards carry the jobs. The numbers that matter on site (job number, claim number, phone) are painted the way a phone number is painted on a van: wide, heavy, tabular, readable from across the street.

The system is built for daylight. Owners use it at an office desk and field workers on a phone in sunlight or in a basement, so it is light-only by design, high in contrast, and dense without being cramped. Colour is spent deliberately: green is the brand body, amber is the one action and the stripe, and every other hue appears only where a job state or priority means something. It refuses the category default of a grey SaaS sidebar with one blue accent, and it must never read as a template or a toy.

On client-facing surfaces (the rating page, PDFs) the livery belongs to the trade business, not to Plumiks: the business name takes the signwritten plate and Plumiks shrinks to a discreet "Hecho con Plumiks" credit with a 16px badge.

**Key Characteristics:**
- Full-width body-green header, 8px amber stripe beneath, business name signwritten in extended 900 caps.
- One typeface, Archivo variable, used at two widths: extended (wdth 118/112) for signwriting and key numbers, normal for UI text.
- Amber is the primary action fill and the stripe; it is never decoration.
- Flat white surfaces on a green-tinted ground, separated by tinted hairlines rather than shadows.
- Square-ish corners (4px pills, 6px controls, 8px containers).
- State colours only where they carry meaning; neutrals everywhere else.
- Light theme only; the `dark:` variant is wired to a class that is never applied.

## Colors

A committed two-colour livery (body green and amber stripe) on green-tinted neutrals, with a small, meaning-only state palette.

### Primary
- **Carrocería Green** (carroceria): the van body. Header field, the next-job plate, the badge field, the browser theme colour, `accent-color`, links on hover, and the dark "Llamar" button on ordinary job cards. Its full scale lives in `--color-marca-50…950` (globals.css).
- **Deep Carrocería** (carroceria-deep): the active navigation tab and hover state on the green field; hover for green buttons.
- **Carrocería Mid** (carroceria-mid): the focus outline and focused input border.
- **Bright Carrocería** (carroceria-bright): the small `#` prefix before job numbers.
- **Carrocería Mist / Pale / Wash**: text on the green field (mist for the "PLUMIKS" maker credit, pale for inactive nav and secondary header text), and wash as the hover fill of job rows and the info notice background.

### Secondary
- **Franja Amber** (franja): the 8px stripe under the header, the 3px inset underline of the active tab, the primary action fill, text selection, and the phone number on the next-job plate.
- **Franja Dark** (franja-oscura): hover fill of amber buttons.
- **Franja Soft** (franja-suave): the "En curso" state pill background.

### Neutral
Tailwind's zinc scale is overridden app-wide with green-tinted values, so every `zinc-*` class is on-palette.
- **Tinta** (tinta): primary ink for all text on the ground, the selected filter chip, and the "Cobrado" pill.
- **Ground** (ground): page background.
- **Surface** (surface): cards, lists, inputs, secondary buttons.
- **Line / Line Strong** (line, line-strong): list dividers and card borders; input and secondary-button borders.
- **Text Secondary / Meta / Faint**: subtitles and client lines; metadata rows and help text; placeholders and scrollbar thumb.

### State (meaning only)
- **Urgente** (urgente): solid red pill with white text; the only saturated red in the app.
- **Alta** (alta-bg / alta-text), **Pendiente** (pendiente-bg / pendiente-text), **En curso** (franja-suave / en-curso-text).
- "Asignado" is a white pill with a 1px ink ring; "Finalizado" is pale green on deep green; "Facturado" is solid body green; "Cobrado" is solid ink; "Cancelado" is muted and struck through.

### Named Rules
**The Livery Rule.** Body green owns the header and the next-job plate; amber owns the stripe and the single primary action per view. Neither colour is used as a decorative tint on content.

**The Meaning-Only Rule.** Red, orange and amber pills appear only for priority or job state. A neutral element never borrows a state colour to look lively.

**The Tinted Neutral Rule.** Use the overridden `zinc-*` scale for every neutral; never introduce a pure grey or a stock Tailwind neutral.

## Typography

**Display Font:** Archivo variable, extended (wdth 118) at weight 900, uppercase
**Body Font:** Archivo variable, normal width (with ui-sans-serif, system-ui fallback)
**Numeral style:** Archivo extended (wdth 112) at weight 800, tabular figures

**Character:** One family carries the whole system by moving along its width axis: stretched and heavy it is signwriting, at normal width it is a plain, sturdy UI face. Body text uses tabular figures globally so columns of numbers align.

### Hierarchy
- **Display** (900, 3rem → 4.5rem at sm, 1.05, uppercase, wdth 118): the bare Plumiks home only.
- **Headline** (900, 1.75rem mobile → 2.25rem at sm, 1.05, uppercase, wdth 118, balanced wrap): every page title via the shared page-heading component, and the claim number on the next-job plate.
- **Title Plate** (900, 1.125rem → 1.5rem, uppercase, wdth 118): the business name in the header; 1.25rem on the client-facing rating plate.
- **Title** (800, 1.0625–1.125rem): section headings inside a page ("Hoy", "Próximas citas"), with counts set in `cifra` in meta grey.
- **Cifra** (800, wdth 112, tabular): job numbers (1.125rem in lists), claim numbers inline, appointment times, and the phone number on the plate (1.5rem → 1.875rem).
- **Body** (400, 1rem, 1.5): inputs and running text; job titles at 600.
- **Body Small** (400, 0.875rem): subtitles, client and address lines; 0.75rem for metadata rows.
- **Label** (500, 0.875rem): form field labels; buttons use 700 (primary) or 600 (secondary) at the same size.
- **Pill** (700, 0.6875rem, 0.025em tracking, uppercase): state and priority pills.

### Named Rules
**The Signwriting Rule.** Extended 900 caps (`rotulo`) are reserved for what would be painted on the van: the business name, page titles, and the one key number on the next-job plate. Never for body copy, buttons or labels.

**The Painted Number Rule.** Any identifier a person reads aloud or dials (job #, claim number, phone, time) is set in `cifra`: wide, heavy, tabular.

## Layout

A single centred column, max 72rem wide, 16px side padding, 24px top padding on mobile and 40px from 640px up. The header spans the full viewport width; its contents align to the same 72rem column.

- **Header:** badge and business name at left, user actions, and navigation at right from 1024px. Below 1024px the navigation drops to its own full-bleed row under the name and scrolls horizontally, its right edge fading out (mask from 82%) to signal more sections.
- **Page head:** headline and subtitle at left, actions (the amber "Nuevo" button) at right, wrapping beneath on mobile.
- **Lists:** one bordered white list with hairline dividers. Each job row is a two-column grid: a fixed number column (3.5rem, 4.5rem from 640px) and a content column with title, pills, client line and an icon metadata row.
- **Agenda:** two-column card grid from 640px; the next job of the day spans both columns.
- **Rhythm:** 4/8/12/16/20/24/40px steps; vertical stacks at 16px (page sections in lists) or 24px (dashboard and agenda).
- **Breakpoints:** 640px (sm), 1024px (lg, the nav tab row stops fading at the edge). The header is always two rows: business name + account, then the section tabs.
- **Print:** header, stripe and nav are hidden.

## Elevation & Depth

Flat by default. Depth comes from the green field against the pale ground, white surfaces against that ground, and 1px tinted borders. Shadows are hairline and functional: a 1px ink-tinted shadow lifts buttons and inputs off the surface just enough to read as pressable, the badge carries a small drop shadow on the green, and the only "elevated" container is the client-facing rating card.

### Shadow Vocabulary
- **Button lift, primary** (`box-shadow: 0 1px 2px rgb(19 32 28 / 0.18)`): amber buttons.
- **Button lift, secondary** (`box-shadow: 0 1px 2px rgb(19 32 28 / 0.08)`): white bordered buttons.
- **Input** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): text fields and selects.
- **Active tab underline** (`box-shadow: inset 0 -3px 0 #f2a900`): the current nav section; a stripe, not elevation.
- **Client card** (`box-shadow: 0 2px 8px rgb(19 32 28 / 0.06)`): the rating page container only.

### Named Rules
**The Flat Panel Rule.** Lists and cards inside the app carry a border, never a shadow. A shadow on a container is reserved for the single client-facing card.

## Shapes

Square-ish and workmanlike. Pills and placeholders use 4px; buttons, inputs, filter chips and nav tabs use 6px; cards, lists and the next-job plate use 8px. Full rounding appears only on small circular controls (photo remove button). The next-job plate rounds only its top corners and ends in an 8px amber bottom border, repeating the header's stripe; the client rating plate ends in a 5px amber border. The badge is a door-shield silhouette (white rim, green field, amber diagonal band, signwritten P) drawn in paths so it renders identically as favicon, header mark and PDF mark.

Icons share one grid: 24px viewBox, 2px stroke, round caps and joins, `currentColor`, sized at 1.1em so they sit on the text line.

## Components

### Buttons
Sturdy, plain and unmistakable; amber means "do the thing".
- **Shape:** gently squared (6px).
- **Primary (amber):** franja fill, tinta text, 700 weight at 0.875rem, 10px × 16px, primary button lift; hover to franja-oscura. Optional leading plus icon for "create" actions. One per view.
- **Secondary:** white, 1px line-strong border, tinta-soft text at 600; hover strengthens the border and fills with ground.
- **Body green:** carroceria fill, white text, 700 weight, 12px tall padding; used for "Llamar" on ordinary job cards; hover to carroceria-deep.
- **On the green plate:** amber "Llamar" and white "Cómo llegar" (deep green text) side by side, full width in a two-column grid.
- **Disabled:** 60% opacity, not-allowed cursor.
- **Focus:** global 2px carroceria-mid outline at 2px offset.

### Chips (filters)
- **Style:** white, 1px line-strong border, 6px radius, 600 at 0.875rem, 8px × 14px, single scrolling row.
- **State:** selected is solid tinta with white text; hover shifts border to carroceria-mid and text to carroceria-deep.

### Pills (state and priority)
- **Style:** 4px radius, 2px × 8px, 0.6875rem uppercase 700 with slight tracking; colours from the State palette. Priority shows only for "Alta" and "Urgente"; normal and low show nothing.

### Cards / Containers
- **Corner Style:** 8px.
- **Background:** surface white on the ground.
- **Shadow Strategy:** none (see The Flat Panel Rule).
- **Border:** 1px line.
- **Internal Padding:** 20px; empty states centre a 0.875rem message with 40px vertical padding.

### Inputs / Fields
- **Style:** white, 1px line-strong border, 6px radius, 10px × 12px, 1rem text, input shadow; label above at 500 0.875rem in text-label, required mark in red.
- **Focus:** border turns carroceria-mid with a 2px ring at 20% of the same green.
- **Error / Disabled:** red 0.875rem message below, `aria-invalid` set; disabled fills with fill-muted.

### Navigation
- **Style:** tabs on the green field, 0.9375rem at 600, 10px × 14px (12px tall on mobile), 6px radius (top corners only on mobile, so the active tab sits on the stripe).
- **States:** inactive in carroceria-pale, hover to 60% deep green with white text; active is carroceria-deep with white text and a 3px amber inset underline, marked `aria-current="page"`.
- **Mobile:** its own horizontally scrolling row below the business name, scrollbar hidden, right edge faded.

### Job List Row
Each row is a link: the job number in `cifra` body green with a smaller bright-green `#`, then title (600), state and priority pills, client · locality, and a 0.75rem metadata row with insurer + claim number, appointment and technician, each led by a line icon. Hover fills the row with carroceria-wash.

### Next-Job Plate (signature)
The first job of today in a technician's agenda becomes a piece of livery: carroceria field, white text, top corners 8px, 8px amber bottom border. It leads with the claim number (or #job number) in headline `rotulo`, then #number and title, the time in `cifra` with client and address in carroceria-pale, the client phone in amber `cifra` at 1.5–1.875rem, and the amber "Llamar" / white "Cómo llegar" pair. Every other appointment is an ordinary white card.

### Header and Stripe
Full-width carroceria header; badge (40px, 48px from 640px) with a small drop shadow, business name in Title Plate `rotulo` truncated on one line, and beneath it a "PLUMIKS" maker credit at 0.6875rem 600 with 0.14em tracking in carroceria-mist. The panel layout wraps the header in an 8px franja bottom border. While the name loads, a pulsing carroceria-mid block holds its place.

## Do's and Don'ts

### Do:
- **Do** keep the header full-width carroceria with the 8px franja stripe beneath it on every signed-in surface.
- **Do** set page titles, the business name and the one hero number of the next-job plate in `rotulo` (Archivo 900, wdth 118, uppercase).
- **Do** set every job number, claim number, time and phone in `cifra` (Archivo 800, wdth 112, tabular).
- **Do** use amber for exactly one primary action per view and for the stripe; use body-green buttons for repeated per-card actions.
- **Do** separate content with 1px tinted borders (line) on white, on the ground background.
- **Do** keep radii at 4px (pills), 6px (controls) and 8px (containers).
- **Do** use the 24px / 2px / round-cap icon set in `currentColor`, inline with text.
- **Do** let the trade business's name lead on client-facing pages, with Plumiks as a small "Hecho con Plumiks" credit.

### Don't:
- **Don't** build a grey SaaS sidebar with a single blue accent; navigation lives in the green header.
- **Don't** add a dark theme or dark sections inside the app; the use scene is daylight.
- **Don't** use state colours (red, orange, amber pills) on anything that is not a job state or priority.
- **Don't** put shadows on lists or cards inside the app.
- **Don't** use stock Tailwind grays or pure greys; the zinc scale is green-tinted on purpose.
- **Don't** let Plumiks branding outrank the business's own name on client-facing pages or PDFs.
- **Don't** render the badge from a font or a raster; use the shared paths.
