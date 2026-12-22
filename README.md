# Jumbo Store Locator

A **Nuxt 4 + TypeScript + Apollo Federation v2 GraphQL** store locator built for the Jumbo Tech Campus front-end engineering assignment.

> **Live Demo:** https://jumbo-5xnn.onrender.com/en-NL  
> *(Hosted on Render's free tier — the first request after 15 minutes of inactivity may take ~30–50 s for a cold start.)*

## Quick Start

Start the Apollo Federation v2 GraphQL subgraph (`:4000`) and the Nuxt 4 web application (`:3000`) with one command:

```bash
docker compose up --build
```

Open **http://localhost:3000** (redirects to `/en-NL`). The GraphQL subgraph playground is also available locally at **http://localhost:4000/graphql**.

### Quick Walkthrough

1. **Browse & paginate:** `/en-NL` renders 12 stores per page across all 806 records (with server-side pagination, 12 / 24 / 48 per-page preference cookie, and URL canonicalization for out-of-range `?page=` values).
2. **Search & filter:** Type `Eindh` in the search box and use Arrow keys + Enter to pick the **Eindhoven** city suggestion, or toggle **Open now**, **Free parking**, **Home delivery**, and **Pick-up**.
3. **Inspect details & map:** Open **Details** on any store for the native `<dialog>` modal (weekly opening hours, facilities, commerce channels, copyable address) or click **Show on map** to focus its clustered Leaflet marker and popup.
4. **Switch locale & inspect live hours:** Toggle **EN / NL** in the header (`/en-NL` ↔ `/nl-NL`) while preserving active query parameters, or pass `?at=2026-01-12T20:00:00Z` to inspect a deterministic frozen timestamp.

### Alternative Startup Options

- **Single root `Dockerfile`:**
  ```bash
  docker build -t jumbo-store-locator .
  docker run --rm -p 3000:3000 jumbo-store-locator
  ```
- **Local development (Node 22.22+ & `pnpm@12.30.1`):**
  ```bash
  npm install -g pnpm@12.30.1
  pnpm install --frozen-lockfile
  pnpm dev
  ```
  *(Note: installing `pnpm@12.30.1` directly avoids a known Corepack `0.32` incompatibility with pnpm 12's `bin/pnpm.mjs` entrypoint on older Node 22 installations.)*

> Architectural rationale and trade-offs: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**
> CI/CD, containers, configuration, and rollback runbooks: **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)**

---

## Core Design Highlights

- **In-memory repository for 806 static stores:** `apps/stores-subgraph` reads `jumbo-store-data.json` (~1.94 MB) once at startup, validates every record with Zod, sanitizes known anomalies, and builds in-memory lookup/search structures behind a `StoreRepository` interface. For a static 806-store dataset this keeps the stack self-contained (zero external database containers to boot) while preserving server-side search, filtering, ordering, and pagination so the raw JSON is never sent to the browser.
- **Amsterdam wall-clock opening hours (`@jumbo/opening-hours`):** Store hours in the JSON mix `+01:00` and `Z` suffixes. Both the subgraph and the web client share `@jumbo/opening-hours`, which interprets wall-clock `HH:MM` intervals in `Europe/Amsterdam` (CET/CEST DST-aware, half-open `[opensAt, closesAt)`, overnight spillover, and Amsterdam midnight rollover from *"Tomorrow"* to *"Today"*).
- **Consistent live updates without idle polling:** After hydration in live mode, the client loads the versioned `storeOpeningIndex` once (cached in `sessionStorage` with a 1-hour TTL and checked on resume/version changes; ~293.5 KB raw JSON, ~7.8 KB gzipped when compressed). A single minute-aligned clock — corrected for client/server skew using fresh, timed server responses — drives the global open count, cards, map pins, popups, and any open detail dialog together. When **Open now** is off, zero time-driven `GetStores` requests are sent; when **Open now** is active, membership changes trigger a single coalesced, bounded refresh (capped at one initial request plus at most one delayed retry per transition if clocks persistently disagree). Setting `?at=<ISO>` freezes the view with no timers, clock correction, or time-driven requests.
- **Handling real-world missing & dirty data:**
  - **Swapped NL coordinates (3 stores: `3154`, `3725`, `3629`):** Auto-detected and normalized so pins plot in the Netherlands rather than the Indian Ocean.
  - **Missing/zero coordinates (16 records):** Normalized to `coordinates: null`; stores stay browsable in the list and detail dialog while omitted from map markers and bounds.
  - **Missing `websiteURL` (3 stores) & `houseNumber` (32 stores):** Typed as nullable and rendered with a *"Website unavailable"* fallback and clean address formatting.
  - **Unknown opening hours (13 records: `3071` with incomplete intervals and 12 stores including `4954` with empty weekly hours):** Distinguished from confirmed closures across cards, detail dialog, weekly schedule section, map pins, and popups — displaying *"Opening hours unavailable"* / *"Openingstijden niet beschikbaar"* with neutral pin styling, omitting a 7-day "Closed" table, and excluding them from **Open now**. Genuine closed days in otherwise valid weeks remain labeled *"Closed"* / *"Gesloten"*.
- **Accessibility & automated checks:** Semantic landmarks, skip link, keyboard-navigable Reka UI combobox, native `<dialog>` with focus restoration, `aria-live="polite"` pagination announcements, `prefers-reduced-motion` support, and automated `@axe-core/playwright` checks (WCAG 2.0/2.1 A and AA tags) covering the main List view, Split view with map, open combobox suggestions, and open detail dialog.

---

## Requirements Coverage

| Priority | Requirement | Implementation |
|---|---|---|
| **Must** | Paginated overview of all stores | Server-side pagination across all 806 stores (12 / 24 / 48 per page, server-confirmed page & range, URL canonicalization) |
| **Must** | Name, address, website link, open/closed status & next opening | Rendered on cards, map popups, and detail dialog with distinct open / closed / unknown-hours states |
| **Must** | TypeScript + Nuxt + Dockerfile + Git repo | Strict TypeScript, Nuxt 4 SSR, per-service Dockerfiles + `docker-compose.yml` + root `Dockerfile` |
| **Should** | Search, filtering & autocomplete | Normalized multi-token search (name, city, street, postal code) + keyboard-accessible Reka UI Combobox grouped by Cities and Stores |
| **Should** | Jumbo styling, accessibility & unit tests | Tailwind CSS v4 with Jumbo brand palette (`#FDC513` / `#1A1A1A`), automated Axe checks, Vitest unit & integration suites |
| **Could** | Map, extra store data, i18n, error/loading states & E2E | Lazy-loaded client-only Leaflet map with clustering, facilities & commerce channels in detail dialog, `/en-NL` & `/nl-NL` locales, retry/offline states, Playwright BDD E2E suite |
| **Bonus 1** | Federated GraphQL server | Standalone `@apollo/subgraph` + `graphql-yoga` Federation v2 subgraph (`@key(fields: "storeId")`, `_service { sdl }`, `_entities`) behind allowlisted Nuxt BFF `/api/graphql` |
| **Bonus 2** | GitHub Actions CI/CD | `.github/workflows/ci.yml` (codegen parity, lint, typecheck, unit/integration coverage, build, Playwright BDD E2E + Axe, Docker smoke checks) and `.github/workflows/cd.yml` (immutable GHCR image publication and optional deploy hooks) |

> **Deployment note:** Pushes to `main` are gated by `.github/workflows/ci.yml` before deploying automatically to Render ([https://jumbo-5xnn.onrender.com/en-NL](https://jumbo-5xnn.onrender.com/en-NL), via Render's **After CI Checks Pass** setting using the root `Dockerfile`), while `.github/workflows/cd.yml` publishes and promotes immutable per-service GHCR images for isolated multi-service hosting (`DEPLOY_HOOK_*` and `PRODUCTION_URL` remain optional for webhook-driven production promotion). Running locally via `docker compose up --build` exercises the full two-container stack.

---

## Useful Commands

```bash
pnpm dev             # Run GraphQL subgraph (:4000) + Nuxt web app (:3000)
pnpm verify          # Run codegen:check, lint, typecheck, and unit/integration tests
pnpm codegen         # Regenerate GraphQL server & client TypeScript types
pnpm codegen:check   # Verify generated GraphQL artifacts are up to date
pnpm lint            # Run ESLint across the workspace
pnpm typecheck       # Run TypeScript checks across shared package, subgraph & Nuxt web app
pnpm test            # Run Vitest unit & composable/GraphQL integration tests
pnpm test:coverage   # Run tests with v8 coverage report
pnpm build           # Production build for all packages & apps
pnpm smoke           # Run live health, readiness, SSR & GraphQL BFF smoke checks
pnpm test:e2e        # Run Playwright BDD (.feature) E2E & Axe checks (requires running servers)
pnpm docker:up       # Build and start multi-container Docker Compose stack
pnpm docker:down     # Gracefully stop Docker Compose stack
```
