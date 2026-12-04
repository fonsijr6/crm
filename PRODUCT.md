# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Responsive web app (Next.js on Vercel). Used on both desktop and mobile browsers; no native app.

## Users

- **Propietario** (owner of a trade business: plumber, electrician, any gremio). Manages work orders, clients, insurers and the team. Mixed use: often from a computer at the office, also from the phone between jobs.
- **Empleado** (field worker). Uses the phone on site: sees assigned jobs, fills in the parte de trabajo, takes before/after photos and collects the client's signature.
- **Cliente final** (the trade business's customer). Never logs in; only reaches the public rating page through a tokenized link (`/valorar/[token]`) and signs the parte on the worker's device.
- **Superadmin** (the product operator). Creates and configures each client company. There is no self-signup.

Target market: autónomos and pymes de oficios in Spain. Interface language: Spanish.

## Product Purpose

Plumiks is a CRM for trade businesses that replaces Excel, paper and WhatsApp for the daily cycle of a job: receive the work (from an insurer or a private client), schedule it, do it, document it with a signed parte, and collect the customer's rating. Success means a small trade business runs its whole job flow in Plumiks without training.

## Positioning

- **Built around insurance claims (siniestros):** jobs can originate from an aseguradora, with the claim data that flow needs, alongside private jobs.
- **Signed parte on site + rating:** photos, client signature and a generated PDF are captured at the job itself, followed by a rating request to the end customer.

## Operating Context

- Jobs (trabajos) have origin (aseguradora / particular), status, priority, an event history, an agenda, and assigned employees.
- Partes de trabajo collect before/after photos, documents and a handwritten signature, and produce a PDF. Files live in private Vercel Blob storage.
- Ratings (valoraciones) are requested from the end customer via a public link.
- Multi-tenant: every company's data is isolated; roles are superadmin, propietario, empleado.

## Capabilities and Constraints

- Live today: clientes (particular / empresa / comunidad), aseguradoras, trabajos, equipo, partes with photos and signature + PDF, agenda, valoraciones, admin company provisioning.
- Planned, not built: invoicing (facturas; Spanish compliance such as VeriFactu applies) and further modules for any gremio.
- Stack: Next.js 16, React 19, Tailwind 4, Drizzle + Neon Postgres, Vercel Blob.

## Brand Commitments

- Name: **Plumiks**. The `<title>` and metadata currently still say "CRM para oficios" and must move to the name.
- Logo: a badge (insignia). It appears in the app, in client-facing documents and on a future marketing site.
- On client-facing surfaces (rating page, signature, PDFs, quotes, invoices) the trade business's own name leads; Plumiks appears discreetly ("Hecho con Plumiks").
- Must never feel like a template nor like a toy.

## Evidence on Hand

- No customers, testimonials, metrics or case studies yet. The first real user (a plumber) is still being onboarded; current data in his company is test data. Do not fabricate proof.

## Product Principles

1. **Usable without training.** Owners and workers are tradespeople, not office software users; every flow must be obvious on first use.
2. **The job site is a first-class place.** Anything a worker does on site (parte, photos, signature) must work one-handed on a phone, quickly.
3. **The insurer flow is core, not an add-on.** Siniestros and private jobs live side by side.
4. **The end customer sees the business at its best.** Public pages (signature, rating) represent the trade business to its customer.
5. **Any gremio.** Terminology and features stay generic to trades, not plumbing-specific.
