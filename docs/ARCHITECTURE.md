# Architecture Options & Trade-Offs Report — Jumbo Store Locator

This document records the architectural decisions made for the Jumbo Store Locator, the alternative approaches considered, their trade-offs, and how the design scales to a production Jumbo Tech Campus environment.

---

## 1. Executive Summary of Chosen Architecture

| Area | Chosen Approach | Primary Reason |
|---|---|---|
| **API / Backend (Bonus 1)** | Standalone Node + TypeScript **Apollo Federation v2 Subgraph** (`apps/stores-subgraph`) consumed through a thin Nuxt BFF proxy (`/api/graphql`) | True contract boundary mirroring Jumbo's Federated GraphQL stack; avoids shipping the 1.94 MB JSON to the browser; eliminates CORS and Docker DNS issues. |
| **Containerization (Must)** | Per-service multi-stage `Dockerfile`s + `docker-compose.yml`, **plus** a convenience root `Dockerfile` | Standard 2-container isolation via `docker compose up`, while also working out of the box if an interviewer literally runs `docker build . && docker run -p 3000:3000`. |
| **Frontend Framework (Must)** | **Nuxt 4** + **TypeScript (strict)** | Latest stable Nuxt with clean `app/` / `server/` TS separation, native SSR, and `useAsyncData` hydration. |
| **GraphQL Client & Typing** | **GraphQL Code Generator** (`TypedDocumentString`) + Nuxt `useAsyncData` / `$fetch` | End-to-end compile-time safety from SDL → resolvers → Vue components with ~0 KB runtime overhead. |
| **Styling & Accessibility** | **Tailwind CSS v4** + Jumbo design tokens + **Reka UI** (Combobox) + native `<dialog>` | Brand palette (`#FDC513` / `#1A1A1A`), keyboard-accessible combobox, native top-layer `<dialog>`, and automated Axe checks on list, map, combobox, and dialog views. |
| **Map Visualization (Could)** | **Leaflet** + OpenStreetMap tiles + marker clustering (lazy-loaded client-only) | Zero API keys or billing required (instant Docker/local UX), lightweight, and deterministic in headless Playwright CI. |
| **Package Manager** | **`pnpm`** (workspace monorepo + Corepack) | Strict dependency isolation (no phantom deps), built-in workspace & `pnpm deploy` for lean Docker layers, fast CI caching. |
| **Time & Opening Hours** | Shared pure ESM rules (`@jumbo/opening-hours`) in `Europe/Amsterdam` with tick-scoped memoization + client-side `@nuxtjs/i18n` localization (`en-NL` default, `nl-NL` toggle) | Immune to viewer/CI browser timezone differences, handles CET/CEST (and all IANA) DST transitions cleanly, and decouples domain logic from translation strings. |
| **CI/CD (Bonus 2)** | **GitHub Actions CI + CD** (`ci.yml` + `cd.yml`): validation + container runtime smoke checks + immutable GHCR image publication, manifest promotion/rollback, and optional live deploy hooks | Automated checks on every PR and commit; GHCR image publication works without external secrets, while live hosting hooks remain optional (see [docs/DEPLOYMENT.md](./DEPLOYMENT.md)). |

---

## 2. Detailed Options & Trade-Offs Analysis

### ADR-01: GraphQL Topology (Federated Backend vs. Embedded vs. Client-Only)

| Option | How It Works | Pros | Cons | When to Choose |
|---|---|---|---|---|
| **A. Standalone Node Federation v2 Subgraph + Nuxt BFF Proxy** *(Chosen)* | `apps/stores-subgraph` runs GraphQL Yoga + `@apollo/subgraph` (`@key(fields: "storeId")`, `_service { sdl }`, `_entities`) on `:4000`. `apps/web` owns no JSON data and proxies `/api/graphql` → subgraph. | True backend/frontend contract boundary; directly mirrors Jumbo's Federated GraphQL architecture; subgraph drops straight behind an Apollo Router; zero CORS issues via BFF proxy. | Two runtimes to orchestrate in Docker/deployment; tiny internal HTTP hop (~1–2 ms). | Best balance of real-world architecture and clean interview narrative. |
| **B. Full Multi-Subgraph + Apollo Router (`subgraph-1` + `subgraph-2` + `router` + `web`)** | Split store metadata and opening hours into two separate Node subgraphs composed by Apollo Router / Gateway. | Literally demonstrates live supergraph query planning across multiple subgraphs. | Artificial split of a single JSON file; 3–4 containers; high boilerplate & cognitive overhead for an 8-hour assessment. | When explicitly building a distributed multi-domain backend demo. |
| **C. Embedded GraphQL Subgraph inside Nuxt Nitro (`/api/graphql`)** | Single Nuxt app hosts GraphQL Yoga + `@apollo/subgraph` in `server/api/graphql.ts`. | Single process, single `Dockerfile`, trivial single-host PaaS deploy (Vercel/Cloudflare/Netlify). | Couples data service lifecycle with the frontend process; blurs backend ownership boundary. | Best when single-container serverless deployment simplicity is top priority. |
| **D. REST API in Nuxt Nitro (`/api/stores`)** | Plain JSON REST endpoints in Nitro without GraphQL. | Minimal dependencies; fast to scaffold. | Misses Bonus Challenge 1 (Federated GraphQL); less flexible projections (e.g. lightweight map pins vs. full store details). | If GraphQL bonus is out of scope. |
| **E. Load JSON directly in browser (SPA / static bundle)** | Import `jumbo-store-data.json` on the client and filter in memory. | Zero backend infrastructure; works on GitHub Pages. | Ships **1.94 MB** raw JSON to every client (hurts LCP/TTI/mobile bandwidth); does not scale past a few thousand stores. | Never recommended when scalability and performance are evaluated. |

---

### ADR-02: Docker Strategy (`docker-compose.yml` vs. Single Root `Dockerfile`)

| Option | Description | Pros | Cons |
|---|---|---|---|
| **A. Per-service `Dockerfile`s + `docker-compose.yml` + Convenience Root `Dockerfile`** *(Chosen)* | Each service has a lean single-process multi-stage `Dockerfile` orchestrated via `docker compose up --build`. A root `Dockerfile` also runs both processes via `docker/start-all.mjs` with coordinated `SIGTERM` shutdown and fail-fast exit if either child terminates unexpectedly (by code or signal). | Works regardless of whether an interviewer runs `docker compose up` OR literally runs `docker build . && docker run -p 3000:3000`. | Root convenience container runs 2 Node processes (explicitly documented as assessment convenience, not production Kubernetes practice). |
| **B. `docker-compose.yml` only (2 Dockerfiles)** | Pure single-process-per-container Docker best practice. | Strict container hygiene. | Fails if a reviewer runs `docker build .` at repo root. |
| **C. Single `Dockerfile` only (requires Embedded Nitro)** | One image, one process. | Zero orchestration friction. | Forces sacrificing standalone GraphQL process isolation. |

---

### ADR-03: GraphQL Client Layer & End-to-End Type Safety

| Option | Bundle Impact | SSR Hydration | Pros | Cons |
|---|---|---|---|---|
| **A. GraphQL Codegen (`TypedDocumentString`) + Nuxt `useAsyncData` / `$fetch`** *(Chosen)* | ~0 KB runtime | Native Nuxt SSR | 100% compile-time type safety from `.graphql` SDL to Vue templates; automatic SSR payload transfer & deduplication; trivial to debug. | No normalized client-side entity cache or optimistic mutations (unneeded for a read-only store locator). |
| **B. `@apollo/client` (`@nuxtjs/apollo`)** | ~40 KB gzip | Requires SSR cache serialization glue | Industry-standard normalized cache, reactive variables, rich DevTools. | Heavy bundle for read-only catalog; Nuxt 4 SSR integration friction. |
| **C. `@urql/vue`** | ~12 KB gzip | Good with `ssrExchange` | Clean exchange pipeline; lighter than Apollo. | Duplicates Nuxt's built-in `useAsyncData` caching and adds extra abstraction. |

---

### ADR-04: Styling, Component Primitives & Accessibility

| Option | Visual Fidelity to Jumbo.com | Accessibility Effort | Pros | Cons |
|---|---|---|---|---|
| **A. Tailwind CSS v4 + Custom Jumbo Tokens + Reka UI + Native `<dialog>`** *(Chosen)* | **Exact** | Built-in WCAG AA primitives | Full control over Jumbo yellow (`#FDC513`), dark charcoal contrast (`#1A1A1A`), typography, and cards; Reka UI handles ARIA Combobox cleanly; native `<dialog>` provides top-layer focus containment without manual focus traps. | Requires authoring custom styled wrappers around headless primitives. |
| **B. Nuxt UI** | High (with theme overrides) | Built-in (uses Reka UI under the hood) | Fastest initial scaffolding. | Risk of looking like a generic Nuxt starter template unless heavily customized. |
| **C. Scoped CSS / SCSS + Custom ARIA** | **Exact** | High (manual ARIA state machines) | Zero CSS framework dependencies. | Hand-rolling combobox keyboard/screen-reader edge cases is error-prone under time constraints. |

---

### ADR-05: Map Library Selection

| Option | API Key Needed? | Bundle & CI Reliability | Pros | Cons |
|---|---|---|---|---|
| **A. Leaflet + OpenStreetMap Tiles + Clustering** *(Chosen)* | **No** | Small, DOM/Canvas (no WebGL) | Works immediately in Docker & Playwright headless CI with zero secrets; crisp custom Jumbo SVG pins and smooth clustering for 790 valid coordinates. | Raster tiles (clean, widely supported, zero WebGL overhead). |
| **B. MapLibre GL JS + OpenFreeMap** | No | Larger, requires WebGL | 60 fps WebGL vector tiles, tilt/rotate, native GeoJSON clustering. | Headless CI without GPU can render blank or flake without SwiftShader flags. |
| **C. Google Maps / Mapbox GL** | **Yes (billing)** | Medium | Polished familiarity & Street View / Places. | Breaks out-of-the-box when interviewers clone and run the repo without provisioning keys. |

---

### ADR-06: Package Manager (`pnpm` vs. `npm` vs. `yarn`)

| Criterion | `pnpm` *(Chosen)* | `npm` | `yarn` (Berry) |
|---|---|---|---|
| **Dependency strictness** | **Strict symlinked store** — eliminates phantom dependencies that break CI/Docker builds. | Flat hoisting allows accidental undeclared imports. | Strict with PnP, but PnP causes compatibility friction with some Nuxt/Vite plugins. |
| **Monorepo ergonomics** | Native `pnpm-workspace.yaml` + `workspace:*` + `pnpm deploy` (pruned production artifacts for Docker). | Basic workspaces; lacks `pnpm deploy` pruning. | Strong workspaces, heavier config surface. |
| **CI & Docker speed** | Content-addressable store + fast lockfile installs + `allowBuilds` supply-chain guard. | Slower installs and larger `node_modules`. | Fast with zero-installs, bloats Git repo if cached in VCS. |
| **Interviewer DX** | `"packageManager": "pnpm@12.30.1"` auto-handled by Node Corepack locally, transparent inside Docker. | Pre-installed with Node. | Requires Corepack enable. |

---

### ADR-07: Data Quality, Opening Hours Timezone & Dirty-Record Policy

Inspecting `jumbo-store-data.json` (806 stores) revealed real production-like inconsistencies:

1. **Swapped coordinates (3 stores: `3154`, `3725`, `3629`):** Latitude (`~4.8`) and longitude (`~52.2`) are reversed.
   - *Chosen:* Auto-detect & normalize swapped Dutch coordinates (`countryCode === 'NL'`, `3 <= lat <= 7.5` and `50.5 <= lng <= 53.7`) in the domain parser, flagging `wasNormalized: true`, and verify with unit tests.
   - *Alternative:* Drop coordinates or leave raw (places 3 Dutch stores in the Indian Ocean).
2. **Zero coordinates (16 stores, e.g. `0042-TEST`, `RFAO`):** `latitude: 0, longitude: 0`.
   - *Chosen:* Normalize to `coordinates: null` so they remain browsable in the paginated list (*"all stores"* requirement) while being safely excluded from map markers and `fitBounds`.
   - *Alternative:* Filter test records out by default (conflicts with *"all stores from the provided JSON document"*).
3. **Opening hours timezones (`+01:00` on 803 stores vs. `Z` on 3 stores) & incomplete/empty hours (`3071` has only `closesAt: "00:01+01:00"`, 12 stores including `4954` have `{}` on all days):**
   - *Chosen:* Evaluate all NL store wall-clock times (`HH:MM`) in **`Europe/Amsterdam`** via `@jumbo/opening-hours` (DST-aware with `±24h` offset bracketing valid across all IANA zones, injectable `now` clock for deterministic tests) and cap the next-opening search at 7 days to return `hasOpeningHours: false` with zero risk of infinite loops. Across the UI (cards, detail dialog, weekly schedule section, map pins, and popups), `hasOpeningHours: false` is rendered as a distinct **unknown** state (*"Opening hours unavailable"* / *"Openingstijden niet beschikbaar"*, neutral pin styling, no 7-day closed table) rather than a confirmed closure, while still excluding those stores from **Open now** and preserving genuine closed days in otherwise valid weekly schedules. Invalid GraphQL `at` timestamp overrides fail fast with `BAD_USER_INPUT` (unmasked via Yoga's `createGraphQLError`) while omitted/blank `at` honors immutable per-request `context.evaluationDate`.
   - *Alternative:* Strictly parse raw ISO offsets (`+01:00`/`Z`) — shifts Dutch stores by +1 hour during summer CEST and shifts the 3 `Z` stores incorrectly.
4. **Startup data invariants & defensive hygiene:**
   - *Chosen:* Zod enforces `http:`/`https:` schemes on `websiteURL` (rejecting `javascript:`/`data:` URLs), both `parseStoreDataset` and `createStoreRepository` fail fast on duplicate `storeId` records, and the in-memory repository exposes frozen defensive copies so callers cannot mutate shared state.

---

### ADR-08: State Persistence (URL Query vs. SSR Cookie vs. `localStorage`)

| State Type | Mechanism | Rationale |
|---|---|---|
| **Shareable search & filter state** (`q`, `city`, `openNow`, `type`, facilities, `page`) | **URL query parameters** + explicit locale prefix (`/en-NL`, `/nl-NL`) | Bookmarkable, shareable, SEO-friendly, and natively integrated with browser Back/Forward. |
| **Personal display preferences** (`pageSize`, `view` mode) *(Chosen)* | **SSR-readable HTTP Cookie (`useCookie`)** | Server reads the user's preferred layout (`list` / `split` / `map`) and `pageSize` on the first SSR request — preventing hydration layout shift (CLS) and avoiding a redundant client-side GraphQL refetch on reload, while keeping URLs clean. |
| **Alternative: `localStorage`** | Client-only storage hydrated in `onMounted` | Invisible to SSR; causes a visible flash from the default `split` layout (12 items) to the user's saved `list` layout (24 items) after hydration. |

---

### ADR-09: Backend Data Loading & Indexing Strategy

| Strategy | How It Works | Pros | Cons | Best Fit |
|---|---|---|---|---|
| **A. Eager Startup Load + Zod Validation + Pre-Indexed In-Memory Repository** *(Chosen)* | Reads `jumbo-store-data.json` (~1.94 MB, 806 stores) once at process boot via `readFileSync`, validates with Zod, sanitizes anomalies, precomputes diacritic-free `searchIndex` + `Map<storeId, ParsedStore>` + facet counts behind a `StoreRepository` interface. | Zero per-request disk I/O (~1–2 ms queries), O(1) `storeId` & `_entities` lookups, fail-fast startup validation, ~5–8 MB RAM, zero external DB containers for interviewers, cleanly swappable behind `StoreRepository`. | Static snapshot (redeploy/restart to refresh), linear O(N) search/geo scan degrades around 50k–100k+ stores, blocking startup parse if file grows to hundreds of MBs. | Self-contained datasets up to ~10k–20k stores where simplicity and zero external infra matter. |
| **B. In-Memory Search & Spatial Indexes** (`MiniSearch` / `FlexSearch` + `RBush`) | Same startup JSON load, but indexes text into an inverted prefix/fuzzy engine and coordinates into an R-tree spatial index in RAM. | Pure TS, zero external infra, typo-tolerant autocomplete & fast map viewport bounding-box queries up to ~100k stores. | Still a static read-only snapshot; higher RAM & startup index build time. | Medium-scale read-only catalogs needing fuzzy search & geo bbox queries. |
| **C. Embedded SQLite (FTS5 + R-Tree)** (`node:sqlite` / `better-sqlite3`) | Seed an embedded SQLite DB from JSON at build/startup; execute SQL pagination, FTS5 search, and spatial queries. | Zero separate DB container, lower RAM than holding JS objects, real SQL indexes & pagination. | Adds schema/DDL layer; native bindings complicate Alpine Docker builds (or experimental `node:sqlite`). | Larger static datasets (10k–1M rows) inside a single container. |
| **D. Streaming JSON Ingestion** (`createReadStream` + `stream-json`) | Stream-parse JSON incrementally instead of `readFileSync` + `JSON.parse`. | Constant low peak memory; doesn't block the Node event loop. | Unnecessary complexity for a 1.94 MB file (parses in ~15 ms once at boot). | Large ETL / 100 MB+ JSON feeds. |
| **E. Hot-Reloadable File / Object Storage Polling** (GCS / S3 + `ETag`) | Fetch JSON from S3/GCS or mounted volume; atomically swap the immutable `StoreRepository` reference on `ETag` change. | Live store/holiday-hour updates without redeploying containers; zero-downtime swaps. | Eventual consistency across pods; still in-memory per replica. | Frequently updated store metadata without running a full DB. |
| **F. PostgreSQL + PostGIS + OpenSearch/Meilisearch + Redis** *(Production Jumbo scale)* | Postgres/PostGIS as source of truth (ACID updates, `ST_DWithin` / bbox geo queries, cursor pagination), synced via CDC to OpenSearch/Meilisearch for typo-tolerant autocomplete, cached via Redis & Apollo Router `@cacheControl`. | Real-time writes, horizontal scaling across replicas, geo-distance sorting (*"nearest stores"*), enterprise HA. | Significant infrastructure & operational overhead; poor take-home DX. | Real production Jumbo Tech Campus backend behind Apollo Router. |

#### Backend Module Boundaries & Operational Profile (`apps/stores-subgraph`)
- **`src/config.ts`:** Pure fail-fast runtime configuration (`parsePort` validating `1..65535`, `resolveEnableGraphiql` defaulting off in production, `resolveCorsConfig` defaulting off in production, and `SERVER_HTTP_TIMEOUTS`).
- **`src/domain/`:** Framework-free domain modules (`rawSchema.ts`, `parser.ts`, `repository.ts`, `filter.ts`, `autocomplete.ts`, `openingHours.ts`, `types.ts` re-exporting opening-hours types from `@jumbo/opening-hours`) with pre-parsed search queries (`prepareSearchQuery`) and tick-scoped `openNow` evaluation.
- **`src/graphql/`:** Apollo Federation v2.7 SDL (`schema.graphql`), immutable per-request `GraphqlContext`, GraphQL Codegen–enforced `Resolvers` (`resolvers.ts`, with strict per-field `at` validation isolated across aliased root fields), and HTTP/Yoga server assembly (`server.ts`) exposing `GET`/`HEAD` `/health` (with `storeCount` & `scheduleVersion`, returning `405` on unsupported methods) and tuned Node HTTP timeouts (`10s` keep-alive, `15s` headers, `30s` request).
- **`src/index.ts`:** Startup diagnostics (`stores`, `scheduleVersion`), `server.on('error')` handling, and idempotent graceful shutdown (`server.closeIdleConnections()` + 8 s forced `closeAllConnections()` fallback).

---

### ADR-10: Live Opening Status Updates (Shared Rules + Minute-Aligned Clock + Schedule Index)

#### Why We Chose This Approach
Naive 60-second GraphQL polling (`setInterval(..., 60_000)`) suffers from four structural problems:
1. **Up to 59 s drift past opening/closing boundaries** (timers anchor to page-load time instead of `:00` wall-clock boundaries).
2. **Unnecessary backend traffic at scale** (every open browser tab queries GraphQL every minute even during midday hours when zero stores change state).
3. **Stale UI surfaces** (open detail modals holding snapshots, imperative map popups, and background tabs returning via `visibilitychange`).
4. **Race conditions under `openNow=true`** (slow network responses resurrecting newly closed rows or missing off-page openings when the total open count stays equal).

To solve all four without introducing WebSocket/push infrastructure, we split responsibilities cleanly:
- **Shared Pure Rules (`packages/opening-hours`):** Framework-independent TypeScript package consumed by both `apps/stores-subgraph` and `apps/web`, implementing half-open `[opensAt, closesAt)` intervals, overnight spillover from the previous day, Amsterdam midnight rollover (`"Tomorrow"` → `"Today"`), and explicit deterministic DST rules (**fall-back ambiguity** picks the earlier/first occurrence; **spring-forward nonexistent gap** advances to the first valid instant immediately after the gap).
- **Consistent GraphQL Snapshot + Compact Schedule Index:** Every search response includes `asOf` and a startup SHA-256 `scheduleVersion`. After hydration in live mode, the client loads `storeOpeningIndex` once independently of `openNow` (all 806 store IDs + weekly hours only, cached in `sessionStorage` by `scheduleVersion` with a 1-hour TTL, deduplicated when concurrent, checked for version mismatch on accepted search responses, and checked for expiry on visibility resume / reconnect).
  - **Measured payload (806 stores):** ~293.5 KB raw JSON (~7.8 KB gzipped in isolation; actual wire transfer size depends on whether the reverse proxy or server compresses `/api/graphql` responses). Both backend and client share `createOpeningStatusEvaluator` to memoize timezone conversions per tick.
  - **Failure degradation:** If loading `storeOpeningIndex` fails, cards and any open detail dialog continue updating locally from their own `openingHours`, bounded exponential backoff retries recovery (up to 3 attempts, plus retry on resume/reconnect or user retry), stale global open counts are hidden rather than presented as live, and expired off-page map pins degrade to unknown until schedules recover.
- **SSR-Safe Minute-Aligned Clock & Skew Correction:** Request-scoped Nuxt `useState` hydrates the first client render from SSR's `asOf` (zero hydration mismatch). After mount in live mode, one minute-aligned scheduler (`60_000 - (effectiveNowMs % 60_000)`) re-reads `Date.now()` on every wake, estimates client/server clock skew via `estimateServerClockOffsetMs` from fresh, timed network responses (`storeOpeningIndex.serverTime` and live `stores.asOf` — never from cached data, frozen `?at=` overrides, unreliable >10 s round trips, or non-advancing timestamps), pauses while `document.visibilityState === 'hidden'`, reconciles on `visibilitychange` / `pageshow` / `online`, and freezes cleanly with zero timers or time-driven requests when `?at=<ISO>` is set.
- **Single Accepted Snapshot, Bounded Reconciliation & Incremental Map Updates:** `useLiveStoreReconciliation` maintains one accepted search result guarded by captured `requestKey`, `asOf`, and superseded `scheduleVersion` checks (plus `AbortController` cancellation on query change, freeze, offline, or unmount), while `useStoreDetailModal` keeps the open dialog entity independent of the active list page so it stays visible and updates live even if the store leaves an `openNow` result set. `deriveLiveMapPinsState` caches pin status across quiet ticks and invalidates immediately whenever schedules arrive or change, while `useLeafletMap` diffs markers incrementally without resetting zoom/pan and queues unresolved `"Show on map"` selections until both Leaflet and the target marker are ready. When `openNow=true`, membership changes (including equal-count swaps) trigger a coalesced refresh bounded to one initial request plus at most one delayed retry per transition if clocks persistently disagree, and out-of-range page numbers returned by server clamping are canonicalized via `router.replace` without duplicate requests.

#### Alternatives Considered & Trade-Offs

| Option | Boundary Accuracy | Backend Load (Idle Tabs) | Off-Page `openNow` Accuracy | Pros | Cons |
|---|---|---|---|---|---|
| **A. Shared Rules + Minute-Aligned Clock + Versioned Schedule Index** *(Chosen)* | Exact `:00` minute boundary | **Zero** time-driven search requests when `openNow` is off (or no boundary crossed) | Exact (compares full 806-store `openStoreIds` set) | Synchronized UI updates across global count, cards, map pins/popups & open dialog; scales without polling; works offline for local status. | Adds a one-time `storeOpeningIndex` fetch (~293.5 KB raw / ~7.8 KB gzip when compressed); unscheduled mid-hour backend edits wait until next navigation/version check or TTL expiry on resume. |
| **B. Minute-Aligned GraphQL Polling (`setTimeout` to `:00`)** | Exact `:00` + network RTT | **High** (1 GraphQL query/min per open tab even with zero transitions) | Exact (server computes every minute) | Single source of truth strictly on server; no shared client calculation package. | Linearly scales backend load with idle tabs; UI lags by network latency; breaks offline. |
| **C. Client-Only Clock on Loaded Page Only (No Schedule Index)** | Exact `:00` for visible cards | Zero when `openNow` off | **Incomplete** (cannot detect off-page openings or compute exact global `openNowCount`) | Zero extra index download. | Global `openNowCount` and off-page map pins drift out of sync; misses off-page openings when `openNow=true`. |
| **D. Server Push (WebSockets / SSE / GraphQL Subscriptions)** | Sub-second including ad-hoc edits | Stateful persistent connections per tab | Exact | Propagates unscheduled emergency/holiday hour edits immediately to all tabs. | Heavy stateful infrastructure (connection brokers, sticky LB, reconnect storms) disproportionate for predictable weekly store hours. |
| **E. Next-Event Boundary Scheduler (instead of 1-min tick)** | Exact next opening/closing/midnight instant | Same as Option A | Exact | Zero timer wakes during quiet hours (e.g., 10:00–18:00). | More complex timer invalidation on schedule changes; unnecessary for 806 stores (straightforward evolution if catalog grows 100×). |
| **F. Server-Returned `nextTransitionAt` + Scheduled & Visibility Refetch** | Next boundary + network RTT (+ jitter) | Low during quiet hours; **bursty at shared boundaries** (`08:00`, `20:00`, `21:00`, `22:00`) | Exact (server recomputes on refetch) | Lowest client-side ownership cost: single source of truth on server, no client schedule index, no clock-skew estimation or bounded retry state, simple `setTimeout` + `visibilitychange` refetch. | Requires network connectivity (degrades offline); synchronized Dutch supermarket hours can trigger thundering-herd refetches across all open tabs unless jittered (which adds UI lag); forces refetches even when `openNow` is off. |

#### Ownership Cost vs. Trade-Off Assessment (Option A vs. Option F)
Option **F** (returning `nextTransitionAt` with each GraphQL response and refetching at that timestamp and on `visibilitychange`) is a strong, lower-complexity alternative under normal connectivity because it removes client-side schedule indexing, clock-skew correction, and bounded reconciliation logic altogether.

We kept Option **A** for this ~806-store Dutch catalog because:
1. **Shared domain rules keep divergence low:** Both server and client import the same pure `@jumbo/opening-hours` package, so rules are maintained in one place rather than duplicated.
2. **Avoids synchronized boundary bursts:** Hundreds of Jumbo stores open or close on the same wall-clock minutes (`08:00`, `20:00`, `21:00`, `22:00`). Evaluating locally eliminates simultaneous tab refetches when `openNow` is off (the default view) and avoids RTT/jitter delay on visible cards, map pins, popups, and open dialogs.
3. **Offline resilience:** Once hydrated, status badges and open detail dialogs continue transitioning accurately offline without failing on a scheduled refetch.

**When Option F becomes the better default:** If the catalog scales past ~10k–100k stores (making a full schedule index impractical), if store schedules change frequently mid-day (e.g., dynamic dark-store capacity closures), or if minimizing frontend state ownership is prioritized over offline continuity and zero-burst `:00` transitions.

#### Known Trade-Offs & Future Evolution
- **Timing guarantee:** Updates occur on the first browser event-loop turn after the `:00` boundary (subject to main-thread availability); replacement rows for server-paginated `openNow=true` lists arrive after the coalesced GraphQL round-trip.
- **Unscheduled schedule edits:** Open tabs check `scheduleVersion` on every accepted search response and re-check the 1-hour index TTL on visibility resume or reconnect; if instant mid-day emergency closures become a requirement, a lightweight version-change push (SSE or GraphQL subscription) can invalidate the index without changing the client clock or UI bindings.
- **Scaling past 100k stores:** Switch from shipping a full `storeOpeningIndex` to a viewport/search-scoped candidate index or server-provided `nextTransitionAt` hint + event-boundary timer.

---

### ADR-11: Continuous Delivery (CD), Hosting & Production Scaling Path

The repository ships a complete **Build Once, Promote Many** delivery workflow (`.github/workflows/cd.yml`) paired with `docker-compose.prod.yml` — see **[docs/DEPLOYMENT.md](./DEPLOYMENT.md)** for full diagrams, verified hosting pricing, required secrets, and rollback runbooks.

| CD Target | Effort | Pros | Cons |
|---|---|---|---|
| **A. Render Free Single-Container Web Service (GitHub *After CI Checks Pass*)** *(Active Demo)* | Lowest ($0/mo, zero secrets/env vars) | Automatically deploys the root `Dockerfile` (`docker/start-all.mjs`, `/api/ready` health check) after `.github/workflows/ci.yml` passes on `main`, with managed HTTPS. | Co-locates `web` and `stores-subgraph` in one container; free tier spins down after 15 min idle (~30–50s cold start). |
| **B. GitHub Container Registry (GHCR)** *(Active Artifacts)* | Lowest (zero external secrets; built-in `GITHUB_TOKEN`) | Publishes immutable `sha-<7char>` per-service Docker images after CI passes on `main`, generates SLSA build provenance on public repos, and promotes `:production` manifests without rebuilding on deploy or rollback. | Artifact registry only until paired with an isolated multi-service container host. |
| **C. Managed Multi-Service PaaS (Render Starter / Fly.io)** *(Supported via deploy hooks)* | Low (configure `DEPLOY_HOOK_SUBGRAPH`, `DEPLOY_HOOK_WEB`, `PRODUCTION_URL`) | Runs `stores-subgraph` privately and `web` publicly with managed HTTPS, rolling replacement, and automated post-deploy smoke verification. | Paid compute (~$6–14/mo for 2 always-on small containers). |
| **D. Self-Hosted Linux VM + `docker-compose.prod.yml`** *(Supported out of the box)* | Low | Pulls immutable GHCR images directly, keeps `stores-subgraph` on an internal-only Docker network, supports 1-command rollback. | Requires managing VM updates and TLS reverse proxy. |

#### Scaling to 100,000+ Stores in Production
- Keep port `4000` (`apps/stores-subgraph`) private behind Apollo Router and/or the Nuxt BFF (`apps/web/server/api/graphql.post.ts`) rather than directly exposed to the public internet; enforce rate limiting, persisted queries (APQ), and query depth/complexity limits at the gateway/router layer. In production (`NODE_ENV=production`), the subgraph disables GraphiQL and wildcard CORS by default unless explicitly opted in via `ENABLE_GRAPHIQL` and `CORS_ORIGIN`.
- Replace the in-memory JSON index in `apps/stores-subgraph` with **PostgreSQL + PostGIS** (spatial bounding-box queries for map viewports) and **OpenSearch / Meilisearch** for typo-tolerant autocomplete.
- Compose `apps/stores-subgraph` behind **Apollo Router** with persisted queries (APQ), `@cacheControl` response caching, and dedicated sibling subgraphs (e.g. Holiday Hours, Live Queue/Inventory).
- Migrate from offset pagination (`page`/`pageSize`) to **Relay cursor-based pagination** (`after`/`first`) for large mutable datasets.
- Cache static store detail views at the CDN edge while hydrating live open/closed indicators on the client.

---

### ADR-12: E2E Testing Strategy (Unified `playwright-bdd` Gherkin Suite)

All E2E tests are authored as Gherkin `.feature` files under `apps/web/tests/e2e/features/` and compiled via **`playwright-bdd`** (`bddgen && playwright test`) into gitignored Playwright specs executed directly by Playwright Test. Unit and GraphQL integration tests remain in Vitest (`*.test.ts`).

#### Clear Separation of Test Layers
- **Unit & Integration Tests (Vitest `*.test.ts`):** Pure domain rules (`packages/opening-hours/tests/`), backend parsing/filtering/GraphQL server (`apps/stores-subgraph/tests/`), and frontend utilities plus composable integration tests (`apps/web/tests/unit/`).
- **Unified E2E Tests (`playwright-bdd` `*.feature`):** End-to-end Gherkin scenarios organized into three feature files (`store-locator.feature`, `live-opening-status.feature`, `resilience-and-a11y.feature`) with strongly-typed Playwright fixtures (`apps/web/tests/e2e/steps/fixtures.ts`) encapsulating independent browser/server clocks, `page.route` interception, and `@axe-core/playwright` checks (main List view, Split view with map, open combobox suggestions, and open detail dialog).

#### Alternatives Considered & Trade-Offs

| Option | How It Works | Pros | Cons |
|---|---|---|---|
| **A. Unified `playwright-bdd` (`*.feature` → Playwright Test)** *(Chosen)* | `bddgen` compiles `.feature` files + TypeScript step definitions into gitignored `.features-gen/` specs executed by Playwright Test in a single `pnpm test:e2e` command. | Single E2E runner with native Playwright parallelism (4 workers), retries, screenshots, traces, and HTML reports; zero duplication between BDD and E2E; clean living documentation in Gherkin. | Adds `bddgen` pre-step and gitignored `.features-gen/` output directory. |
| **B. Separate Playwright `.spec.ts` + Standalone `@cucumber/cucumber`** | Two runners (`playwright test` + `cucumber-js`) splitting business flows and technical tests. | Zero spec generation step. | Duplicates core happy paths across two suites and loses Playwright's native parallelism/traces for BDD runs. |
| **C. Playwright `.spec.ts` Only (No Gherkin)** | All E2E tests authored directly in `*.spec.ts`. | Lowest dependency count. | Less readable as living acceptance specifications for non-engineering stakeholders. |
