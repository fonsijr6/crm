---
version: 1
slug: "src-app-panel-layout-tsx"
primary_target: "src/app/panel/layout.tsx"
related_targets: ["src/components/cabecera.tsx","src/components/ui.tsx","src/app/globals.css"]
---

# Panel de Plumiks (shell de la app)

Scope: the app shell (header, navigation, base components, tokens) shared by every /panel, /admin, /login and client-facing route, plus the Plumiks badge (insignia). Visitor mode: Operate.

Audience and job: trade-business owners (desktop at the office and phone between jobs) and field workers (phone on site, often in sunlight or basements) run the job cycle: siniestro or private job, agenda, signed parte, rating.

Constraints: client-facing pages and PDFs lead with the trade business's own name; Plumiks appears discreetly ("hecho con Plumiks"). Must not look like a template or like a toy. Light theme only: the use scene is daylight on site and an office desk.

Memorable moment: the header reads like the business's van door, and the next job's key numbers read like the phone number painted on it.

Unresolved: a fuller dashboard composition (the hero-metric counter row stays for now as incumbent), invoicing and quote screens inherit this shell later.

## Direction contract

THESIS: Plumiks wears the trade's own livery: the shell is the business's van door, its name signwritten on a committed body colour with an amber stripe. Refuses the category default, a grey SaaS sidebar with one blue accent.

OWN-WORLD: Body green #0E5A4A field for the header, a deeper green for the active tab, amber #F2A900 stripe and primary-action fill, ink #13201C on a green-tinted ground #F3F5F2, tinted neutral lines. Archivo variable: extended 900 caps for company name, page titles and key numbers (expedientes, phones, job numbers); normal width for UI text. Square-ish 6px radii, flat white tables, state colours only where they carry meaning.

STORY: The owner sees at once what is open, urgent and next, then opens a job; the worker sees today's jobs and taps the next address or phone. Both act from the shell without hunting.

FIRST VIEWPORT: Green header full width with an 8px amber stripe beneath: badge plus signwritten business name at left with account controls at right; the navigation always sits on its own row of tabs beneath (scrolling on phones), because brand + eight sections + account controls never fit one row without truncating the business name. Below on the ground: extended-caps page title, then the work: filters and the amber "+ Nuevo trabajo" action at the top right of the content, the job list beneath.

FORM: Rótulo de furgoneta (van livery), 7th of the ordered grounded list, assigned by the roll; seed:4b3e7a004b315dd9. Signature move: the signwritten plate, extended caps for the business name and for the job numbers that matter.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
