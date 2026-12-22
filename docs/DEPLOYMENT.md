# Deployment, CI/CD & Operations Guide — Jumbo Store Locator

This document describes how the Jumbo Store Locator is built, verified, packaged, delivered, operated, and rolled back.

---

## 1. Delivery & Runtime Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / User"]
    Browser["Web Browser"]
  end

  subgraph Edge["Public Ingress / TLS"]
    Ingress["Platform HTTPS Ingress"]
  end

  subgraph PrivateNet["Private Service Network"]
    Web["@jumbo/web (Nuxt 4 SSR + BFF)\n:3000\n/api/health (liveness)\n/api/ready (readiness)\n/api/graphql (allowlisted BFF)"]
    Subgraph["@jumbo/stores-subgraph\nApollo Federation v2\n:4000 (private)\n/health, /graphql"]
  end

  Browser -->|HTTPS GET /en-NL, POST /api/graphql| Ingress
  Ingress -->|HTTP :3000| Web
  Web -->|Private HTTP :4000/graphql & /health| Subgraph
```

### Network & Security Boundaries
- **Public service (`@jumbo/web`):** Serves SSR pages, static assets, liveness (`/api/health`), readiness (`/api/ready`), and an allowlisted GraphQL BFF endpoint (`/api/graphql`). The browser **never** talks directly to `stores-subgraph`.
- **Private service (`@jumbo/stores-subgraph`):** Runs on the internal network only in production (`docker-compose.prod.yml` exposes no host port). With `NODE_ENV=production`, GraphiQL (`ENABLE_GRAPHIQL=false`) and wildcard CORS (`CORS_ORIGIN=false`) are disabled by default.
- **TLS termination:** Owned by the hosting platform ingress (or reverse proxy in self-hosted Compose). Neither Node container terminates TLS directly.

---

## 2. CI/CD Pipeline Architecture

```mermaid
flowchart TD
  PR["Pull Request"] --> CI["CI Workflow (.github/workflows/ci.yml)\nRead-only (contents: read)"]
  Main["Push to main"] --> CI

  subgraph CIJobs["CI Validation Gates"]
    Q["quality\ncodegen:check, lint, typecheck"]
    U["unit-tests\nVitest + coverage"]
    E["e2e-and-a11y\nbuild, smoke, Playwright BDD E2E,\nAxe WCAG 2.1 AA"]
    D["docker-verify\nCompose & root Dockerfile build,\nboot, smoke, graceful shutdown"]
    Q --> E
    U --> E
    Q --> D
    U --> D
  end

  CI --> CIJobs
  CIJobs -->|CI succeeds on main push| CD["CD Workflow (.github/workflows/cd.yml)\nSerialized (cd-production)"]
  Dispatch["Manual workflow_dispatch\n(optional rollback image_tag)"] --> CD

  subgraph CDJobs["Build Once, Promote Many"]
    R["resolve-release\nCompute sha-7char or rollback tag"]
    P["publish-images (main only)\nBuild & push immutable GHCR images\n+ SLSA attestation (public repos)"]
    Dep["deploy-production (environment: production)\nPromote :production manifest (no rebuild)\nTrigger ordered hooks -> post-deploy smoke"]
    R -->|mode=publish| P --> Dep
    R -->|mode=rollback| Dep
  end

  CD --> CDJobs
```

### Workflow Summary

| Workflow | Trigger | Permissions | Concurrency | Purpose |
|---|---|---|---|---|
| **CI** ([ci.yml](../.github/workflows/ci.yml)) | `pull_request`, `push` (`main`), `workflow_dispatch` | `contents: read` | Per-ref; cancels superseded PR runs, never cancels `main` | Reproducible verification of codegen, lint, types, tests, E2E/BDD/a11y, and container runtime smoke checks |
| **CD** ([cd.yml](../.github/workflows/cd.yml)) | `workflow_run` (after `CI` succeeds on `main`), `workflow_dispatch` | `contents: read` (top-level); `packages: write` (+ `id-token`/`attestations: write` in publish job) | `cd-production` with `cancel-in-progress: false` | Publishes immutable GHCR images (`sha-<7char>`), promotes `:production` manifest without rebuild, optionally triggers ordered deploy hooks and runs post-deploy smoke verification |

### Single Sources of Truth
- **Node.js version:** `.node-version` (`22`), consumed by local version managers and GitHub Actions (`node-version-file`).
- **Package manager version:** `"packageManager": "pnpm@12.30.1"` in root `package.json`, installed via `pnpm/action-setup@v6` in CI, `npm install -g pnpm@12.30.1` in Dockerfiles and local setups (avoiding Corepack `0.32` incompatibility with pnpm 12 on older Node 22 runtimes).
- **Verification commands:** Defined once in root `package.json` (`pnpm verify`, `pnpm codegen:check`, `pnpm smoke`) and reused identically by developers and CI.

### Image Publication vs. CI-Gated Live Deployment
The repository separates **live demo hosting** from **immutable multi-service artifact delivery**:
- **CI-gated Render deployment *(Active)*:** Render is connected to the GitHub repository with **Auto-Deploy set to *After CI Checks Pass***. Once `.github/workflows/ci.yml` passes on `main`, Render builds and deploys the single-container root `Dockerfile` (`docker/start-all.mjs`, `/api/ready` health check, zero required environment variables).
- **Immutable GHCR publication *(Active)*:** In parallel after CI succeeds on `main`, `.github/workflows/cd.yml` builds and pushes immutable `sha-<7char>` per-service images (`jumbo-stores-subgraph` and `jumbo-web`) to GHCR and promotes the `:production` manifest tag without rebuilding.
- **Webhook-driven multi-service promotion *(Optional)*:** Triggering external deploy hooks (`DEPLOY_HOOK_SUBGRAPH`, `DEPLOY_HOOK_WEB`) and running post-deploy smoke verification against `PRODUCTION_URL` inside `cd.yml` remain optional for isolated two-service production hosts; they are skipped when those secrets/variables are not configured.

---

## 3. Container Architecture

| Artifact | Purpose | Base / Runtime | Non-Root User | Health Check |
|---|---|---|---|---|
| `apps/stores-subgraph/Dockerfile` | Production standalone Federation v2 subgraph | Multi-stage `node:22-alpine` + pruned `pnpm deploy` (`dist`, `data`, prod `node_modules` only) | `subgraph` | `GET /health` on `127.0.0.1:${PORT:-4000}` |
| `apps/web/Dockerfile` | Production Nuxt 4 SSR + Nitro BFF | Multi-stage `node:22-alpine` (`.output` only) | `nuxt` | `GET /api/health` on `127.0.0.1:${PORT:-3000}` |
| `Dockerfile` (repo root) | Single-container quick evaluation (`docker build . && docker run -p 3000:3000`) | Multi-stage `node:22-alpine` supervised by `docker/start-all.mjs` | `appuser` | `GET /api/ready` on `127.0.0.1:${PORT:-3000}` |
| `docker-compose.yml` | Local multi-container production-like stack | Builds per-service images, GraphiQL enabled on `:4000` | `subgraph` / `nuxt` | `subgraph /health` -> `web /api/ready` |
| `docker-compose.prod.yml` | Self-hosted immutable GHCR deployment | Pulls `ghcr.io/<owner>/jumbo-*:${IMAGE_TAG:-production}`, keeps subgraph private | `subgraph` / `nuxt` | `subgraph /health` -> `web /api/ready` |

Every container image carries OCI labels (`org.opencontainers.image.revision`, `version`, `created`) and runtime `APP_VERSION` / `BUILD_SHA` environment variables, surfaced via `GET /api/health` and `GET /api/ready`.

---

## 4. Runtime Configuration & Required Secrets

See [.env.example](../.env.example) for the complete annotated template.

### Application Environment Variables

| Variable | Service | Required | Default | Visibility | Purpose |
|---|---|---|---|---|---|
| `PORT` | Both | No | `4000` (subgraph) / `3000` (web) | Private | HTTP listen port (`1..65535`) |
| `HOST` | Both | No | `0.0.0.0` | Private | Network bind address |
| `NUXT_GRAPHQL_ENDPOINT` | `web` | Prod: Yes | `http://127.0.0.1:4000/graphql` (Docker image: `http://stores-subgraph:4000/graphql`) | Private (server-only) | Internal GraphQL endpoint for SSR and `/api/graphql` BFF |
| `ENABLE_GRAPHIQL` | `stores-subgraph` | No | `true` (dev), `false` (prod) | Private | Toggles GraphiQL playground |
| `CORS_ORIGIN` | `stores-subgraph` | No | `*` (dev), `false` (prod) | Private | Allowed CORS origin(s) or `false` |
| `STORE_DATA_PATH` | `stores-subgraph` | No | Bundled `data/jumbo-store-data.json` | Private | Override path to store JSON snapshot |
| `SUBGRAPH_PORT` | Root container | No | `4000` | Private | Internal loopback port for co-located subgraph (must differ from `PORT`) |
| `APP_VERSION` / `BUILD_SHA` | Both | No (set by Docker build args) | `1.0.0` / `dev` | Public (health metadata) | Revision traceability in `/api/health`, `/api/ready`, and `x-app-revision` header |

### GitHub Repository / Environment Configuration (Optional Live Deploy)
Publishing immutable images to GHCR works **out of the box** using GitHub's built-in `GITHUB_TOKEN` (zero external secrets required).

To connect an external container hosting provider (e.g. Render, Fly.io, or a webhook receiver) to the `production` GitHub Environment:

| Kind | Name | Scope | Purpose |
|---|---|---|---|
| Secret | `DEPLOY_HOOK_SUBGRAPH` | Environment: `production` | Webhook URL to deploy `stores-subgraph` first |
| Secret | `DEPLOY_HOOK_WEB` | Environment: `production` | Webhook URL to deploy `web` second |
| Variable | `PRODUCTION_URL` | Environment: `production` | Public HTTPS base URL verified by post-deployment `scripts/smoke-test.mjs` |

> **Repository settings recommended:** Enable branch protection on `main` requiring `quality`, `unit-tests`, `e2e-and-a11y`, and `docker-verify` checks before merge, and optionally configure required reviewers on the `production` GitHub Environment.

---

## 5. Hosting Options & Cost Comparison

The application is stateless (~5–8 MB RAM for the in-memory store repository, ~60–120 MB RSS per Node process) with zero external databases required.

| Option | Topology | Verified Pricing (as of 2026) | Free-Tier / Operational Notes | Best Fit |
|---|---|---|---|---|
| **GHCR + Self-Hosted Docker Compose** *(Included)* | `docker-compose.prod.yml` on any Linux VM behind Caddy/Nginx TLS | GHCR free for public images; VM ~$4–6/mo | Full control, zero vendor lock-in; you manage OS patching and TLS proxy | Existing org VM or minimal-cost always-on host |
| **Fly.io** | 2 Machines (`jumbo-web` public + `jumbo-stores-subgraph` on Fly 6PN private network) | `shared-cpu-1x` 256MB `~$2.19/mo`, 512MB `~$3.69/mo` per machine (US baseline; slight EU `ams` variance; billed/sec; optional dedicated IPv4 `$2/mo`) | Estimated `~$6–8/mo` total for 2 always-on 512MB machines; supports GHCR image pulls, native TLS, private DNS (`.internal`) | Lowest-cost managed containers near NL (`ams` region) |
| **Render (Free — Single Container)** *(Active Demo)* | 1 Web Service built from root `Dockerfile` (`docker/start-all.mjs` running Nuxt + loopback subgraph) | Free web service `$0/mo` (`0.1 vCPU`, `512 MB RAM`, 750 hrs/mo; no credit card) | Connected to GitHub with **Auto-Deploy: After CI Checks Pass**, `/api/ready` health check, zero required env vars; spins down after 15 min idle (~30–50s cold start) | Zero-cost public demo gated on GitHub CI |
| **Render (Starter — Multi-Service)** | 1 Web Service (`jumbo-web`) + 1 Private Service (`jumbo-stores-subgraph`) pulling `:production` from GHCR | Hobby workspace `$0/mo`; Starter compute `0.5c-512mb` is `$7/mo` per always-on service (Private Services require Starter; same-region private traffic is free) | Estimated `$14/mo` total for 2 always-on Starter services; native deploy hooks plug directly into `cd.yml` | Always-on managed multi-service PaaS with built-in TLS and webhooks |

*Assumptions:* Low-to-moderate traffic (< 5 GB egress/mo), single replica per service, no external database. Higher availability (2+ replicas, autoscaling, CDN) increases monthly compute accordingly.

---

## 6. Operational Runbooks

### Local Development & Pre-PR Verification
```bash
npm install -g pnpm@12.30.1
pnpm install --frozen-lockfile
pnpm dev          # Hot-reload subgraph (:4000) + Nuxt web (:3000)
pnpm verify       # Runs codegen:check, lint, typecheck, and all unit/integration tests
```

### Local Production-Like Containers & Smoke Testing
```bash
pnpm docker:up    # Builds and starts multi-container Compose stack in background
pnpm smoke -- --web-url http://127.0.0.1:3000 --subgraph-url http://127.0.0.1:4000
pnpm docker:down  # Graceful shutdown (15s timeout)
```

### Deploying a Verified Release (Self-Hosted Compose)
```bash
IMAGE_REPO_OWNER=<lowercase-github-owner> IMAGE_TAG=sha-<7char> \
  docker compose -f docker-compose.prod.yml pull && \
IMAGE_REPO_OWNER=<lowercase-github-owner> IMAGE_TAG=sha-<7char> \
  docker compose -f docker-compose.prod.yml up -d
```

### Identifying the Currently Deployed Revision
```bash
curl -fsS https://<your-domain>/api/health
# {"status":"ok","service":"jumbo-web","version":"1.0.0","revision":"7d6d851"}

curl -fsS https://<your-domain>/api/ready
# {"status":"ready","service":"jumbo-web","version":"1.0.0","revision":"7d6d851","upstream":{"status":"ok","service":"jumbo-stores-subgraph","storeCount":806,"scheduleVersion":"v1-..."}}
```

### Rollback Procedure (No Source Rebuild Required)
Because every `main` build publishes immutable `sha-<7char>` images in GHCR:

1. **Identify the previous healthy tag** from GitHub Actions `CD` run history or GitHub Packages (`ghcr.io/<owner>/jumbo-web` and `jumbo-stores-subgraph`).
2. **Via GitHub Actions (recommended for webhook-connected hosting):**
   - Go to **Actions → CD → Run workflow**.
   - Enter `image_tag`: `sha-<previous-7char>`.
   - The workflow atomically repoints `:production` to the previous immutable manifest digest (zero rebuild), triggers ordered deploy hooks, and runs `scripts/smoke-test.mjs --expected-revision <previous-7char>`.
3. **Via Self-Hosted Docker Compose:**
   ```bash
   IMAGE_REPO_OWNER=<lowercase-github-owner> IMAGE_TAG=sha-<previous-7char> \
     docker compose -f docker-compose.prod.yml up -d
   node scripts/smoke-test.mjs --web-url http://127.0.0.1:3000 --expected-revision <previous-7char>
   ```
4. **Incompatible configuration changes:** If a rollback requires reverting an environment variable change, restore the previous variable value in your hosting platform / `.env` **before** triggering step 2 or 3.

### Troubleshooting

| Symptom | First Check | Likely Cause & Fix |
|---|---|---|
| `/api/health` returns `200`, `/api/ready` returns `503` (`upstream: unreachable`) | Check `NUXT_GRAPHQL_ENDPOINT` and `stores-subgraph` container logs | Subgraph crashed, wrong internal hostname/port, or startup failed on malformed JSON data |
| `POST /api/graphql` returns `400 Unsupported GraphQL operation` | Run `pnpm codegen:check` | Client query changed without regenerating `apps/web/app/graphql/generated/` allowlist, or external caller sent an unallowlisted query |
| `docker build` fails on `pnpm install --frozen-lockfile` | Check `pnpm-lock.yaml` parity locally | Dependency manifest modified without updating lockfile (`pnpm install`) |
| `CD` workflow skips external deploy | Check `production` environment secrets (`DEPLOY_HOOK_SUBGRAPH`, `DEPLOY_HOOK_WEB`) | External deploy hooks are not configured; GHCR images were still published and promoted |
| `smoke-test.mjs` times out waiting for expected revision | Inspect host deployment logs and `curl /api/health` | Rolling deploy failed healthcheck on the hosting provider and stayed on the previous revision |

### Operational Limitations
- **Active Render free-tier demo:** Uses the single-container root `Dockerfile` (co-located loopback subgraph) with Render's **After CI Checks Pass** GitHub integration rather than isolated multi-container hosting. Free web services spin down after 15 minutes of inactivity (~30–50s cold start on the next request), and Git-triggered Render builds default `BUILD_SHA` to `dev` (unlike `cd.yml` GHCR builds, which stamp the exact commit SHA).
- **Static store snapshot:** `stores-subgraph` loads `jumbo-store-data.json` once at process boot (~15 ms). Updating store data requires rebuilding/redeploying the image or mounting an updated file via `STORE_DATA_PATH` and restarting the service.
- **Zero-downtime guarantee:** Depends on the chosen hosting platform's rolling replacement / health-gated traffic switch (supported natively by Render, Fly.io, and Cloud Run; single-host `docker compose up -d` incurs a brief restart window).
