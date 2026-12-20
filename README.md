# Jumbo Store Locator

A full-stack **Nuxt 4 + TypeScript + Apollo Federation v2 GraphQL** store locator built for the Jumbo Tech Campus front-end engineering assignment.

It fulfills **all MoSCoW functional and non-functional requirements** (`Must`, `Should`, `Could`) as well as **both bonus challenges** (Federated GraphQL server & GitHub Actions CI).

> Looking for architectural rationale and trade-offs? See **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**.
> Looking for CI/CD workflows, container architecture, environment variables, and rollback runbooks? See **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)**.

---

## Quick Start

### Option 1: Docker Compose (Recommended — Isolated Multi-Container Setup)

Spins up the standalone Apollo Federation v2 GraphQL subgraph (`:4000`) and the Nuxt 4 web app (`:3000`) with container healthchecks:

```bash
docker compose up --build
```

- **Web App:** http://localhost:3000
- **GraphQL Playground (Federation v2 Subgraph):** http://localhost:4000/graphql

### Option 2: Single `Dockerfile`

If you prefer running a single container directly from the root `Dockerfile`:

```bash
docker build -t jumbo-store-locator .
docker run --rm -p 3000:3000 jumbo-store-locator
```

Then open **http://localhost:3000**.

### Option 3: Local Development (Node 22+ & `pnpm`)

```bash
corepack enable
pnpm install
pnpm dev
```

This runs both `@jumbo/stores-subgraph` (`:4000`) and `@jumbo/web` (`:3000`) in parallel with hot reload.

---

## Requirements Coverage

| Priority | Requirement | Implementation |
|---|---|---|
| **Must** | Paginated overview of all stores | Server-side paginated overview of all **806** stores (12 / 24 / 48 per page, URL-synced) |
| **Must** | Store name, address, website link, open/closed status | Displayed on every card & detail modal with graceful fallback for the 3 stores lacking a `websiteURL` |
| **Must** | Next opening time when closed (e.g. *"Tomorrow at 09:00"*) | Shared `@jumbo/opening-hours` rules (`Europe/Amsterdam`, DST-aware, overnight & midnight rollover) + minute-aligned client clock & versioned `storeOpeningIndex` so cards, map popups, open dialogs, and `openNow` filters flip at the exact closing minute with zero idle polling |
| **Must** | TypeScript + Nuxt + Dockerfile + Git repo | Strict TypeScript, Nuxt 4, multi-stage per-service Dockerfiles + `docker-compose.yml` + root `Dockerfile` |
| **Should** | Search filtering & autocomplete | Normalized multi-token search (name, city, street, postal code with/without spaces) + keyboard-accessible Reka UI Combobox grouped by **Cities** and **Stores** |
| **Should** | Styled like Jumbo.com & intuitive UI | Jumbo brand palette (`#FDC513` yellow, `#1A1A1A` charcoal for AAA contrast on yellow), responsive List / Split / Map layouts |
| **Should** | Strongly typed, performant & scalable | Zod runtime validation at JSON boundary + GraphQL Code Generator (`TypedDocumentString`) + server-side pagination/projections (never ships the 1.94 MB JSON to the browser) |
| **Should** | Accessibility (WCAG 2.1 AA) | Semantic landmarks, skip link, native `<dialog>` modal, `role="list"` grid, disambiguated accessible names (WCAG 2.5.3), `:focus-visible`, IME-safe Enter submit, automated `@axe-core/playwright` audit |
| **Should** | Unit tests for parsing & filtering | Vitest unit + GraphQL integration suite covering data sanitization, opening-hours edge cases, search/filtering, autocomplete, pagination, and Federation resolvers |
| **Could** | Interactive map view | Lazy-loaded client-only Leaflet map with marker clustering, custom Jumbo pins, popups, and zero API keys required |
| **Could** | Extra JSON data (facilities & commerce) | Highlight chips on cards + native accessible detail dialog with 7-day opening hours table, all 14 facility attributes, and commerce channels |
| **Could** | Internationalization & localization | `@nuxtjs/i18n` (`strategy: 'prefix'`) with explicit URL locales (`/en-NL` default, `/nl-NL` Dutch) preserving query filters on switch |
| **Could** | Error & loading states | Skeleton cards, empty state with filter reset, and alert banner with Retry action |
| **Could** | Automated E2E tests | Playwright technical E2E + Axe WCAG 2.1 AA suite **plus** lightweight Cucumber BDD Gherkin scenarios (`pnpm test:bdd`) covering core customer journeys |
| **Bonus 1** | Federated GraphQL server | Standalone Node `@apollo/subgraph` + `graphql-yoga` Federation v2 subgraph (`@key(fields: "storeId")`, `_service { sdl }`, `_entities`) consumed via thin Nuxt BFF proxy `/api/graphql` |
| **Bonus 2** | GitHub Actions CI/CD | `.github/workflows/ci.yml` (codegen parity, ESLint, TypeScript, Vitest + coverage, production build, Playwright E2E + Cucumber BDD + Axe a11y, Compose & root container runtime smoke checks) + `.github/workflows/cd.yml` (immutable GHCR image delivery, `:production` manifest promotion, pluggable deploy hooks, rollback without rebuild, post-deploy smoke verification) |

---

## Real-World Data Edge Cases Handled

Inspecting `jumbo-store-data.json` surfaced several real-world inconsistencies that are explicitly sanitized and covered by unit tests:

- **Swapped NL coordinates (3 stores: `3154`, `3725`, `3629`):** Latitude (`~4.8`) and longitude (`~52.2`) are reversed. Auto-detected and normalized in `parser.ts` so markers plot in the Netherlands rather than the Indian Ocean.
- **Zero coordinates (16 records, e.g. `0042-TEST`, `RFAO`):** Normalized to `coordinates: null` so they remain accessible in the list without placing pins at Null Island `(0, 0)` or distorting map bounds.
- **Missing `websiteURL` (3 stores) & `houseNumber` (32 stores):** Typed as nullable and formatted cleanly without broken links or trailing spaces.
- **Partial / empty opening hours (`3071` has only `closesAt: "00:01+01:00"`; 12 stores have `{}` all week):** Bounded 7-day search avoids infinite loops and renders a localized *"Opening hours unavailable"* state.
- **Mixed timezone suffixes (`+01:00` vs. `Z`):** Evaluated consistently as `Europe/Amsterdam` wall-clock time (DST-aware for CET/CEST).

---

## Why `pnpm`?

1. **Strict dependency isolation:** Symlinked `node_modules` prevents phantom dependencies from slipping past local dev and breaking CI or Docker builds.
2. **First-class workspace & Docker support:** Native `pnpm-workspace.yaml` and `pnpm deploy` produce minimal pruned production layers in multi-stage Dockerfiles.
3. **Supply-chain security & speed:** Explicit build-script allowlisting (`allowBuilds`) plus content-addressable caching accelerates GitHub Actions CI.
4. **Zero-friction reproducibility:** `"packageManager": "pnpm@12.30.1"` integrates with Node's built-in Corepack locally and runs transparently inside Docker.

---

## Useful Commands

```bash
pnpm dev             # Run GraphQL subgraph (:4000) + Nuxt web app (:3000)
pnpm verify          # Run codegen:check, lint, typecheck, and unit/integration tests
pnpm codegen         # Regenerate GraphQL server & client TypeScript types
pnpm codegen:check   # Verify generated GraphQL artifacts are up to date (works pre-commit & in CI)
pnpm lint            # Run ESLint across the workspace
pnpm typecheck       # Run TypeScript checks across shared package, subgraph & Nuxt web app
pnpm test            # Run Vitest unit & GraphQL integration tests
pnpm test:coverage   # Run tests with v8 coverage report
pnpm build           # Production build for all packages & apps
pnpm smoke           # Run live health, readiness, SSR & GraphQL BFF smoke checks
pnpm test:e2e        # Run Playwright E2E & WCAG 2.1 AA Axe audit (requires running servers)
pnpm test:bdd        # Run Cucumber BDD Gherkin acceptance scenarios (requires running servers)
pnpm docker:up       # Build and start isolated multi-container Docker Compose stack
pnpm docker:down     # Gracefully stop Docker Compose stack
```
