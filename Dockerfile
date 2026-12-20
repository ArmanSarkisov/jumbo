# syntax=docker/dockerfile:1.7
# Convenience single-container Dockerfile for quick evaluation:
#   docker build -t jumbo-store-locator .
#   docker run --rm -p 3000:3000 jumbo-store-locator
#
# For isolated multi-container deployment (one process per container), use:
#   docker compose up --build

FROM node:25-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV PATH="$PNPM_HOME:$PATH"
ENV NUXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json ./
RUN corepack enable && corepack install

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/opening-hours/package.json ./packages/opening-hours/package.json
COPY apps/stores-subgraph/package.json ./apps/stores-subgraph/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile

FROM deps AS build
COPY packages ./packages
COPY apps ./apps
COPY docker ./docker
RUN pnpm build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm --filter @jumbo/stores-subgraph --prod deploy --legacy /prod/stores-subgraph

FROM node:25-alpine AS runner
ARG APP_VERSION=1.0.0
ARG BUILD_SHA=dev
ARG BUILD_DATE=""

LABEL org.opencontainers.image.title="jumbo-store-locator" \
      org.opencontainers.image.description="Single-container convenience image for Jumbo Store Locator" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${BUILD_SHA}" \
      org.opencontainers.image.created="${BUILD_DATE}"

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV SUBGRAPH_PORT=4000
ENV APP_VERSION=${APP_VERSION}
ENV BUILD_SHA=${BUILD_SHA}

RUN addgroup -S nodejs && adduser -S appuser -G nodejs
COPY --from=build --chown=appuser:nodejs /prod/stores-subgraph ./stores-subgraph
COPY --from=build --chown=appuser:nodejs /app/apps/web/.output ./web/.output
COPY --from=build --chown=appuser:nodejs /app/docker/start-all.mjs ./start-all.mjs

USER appuser
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3000}/api/ready" || exit 1

CMD ["node", "start-all.mjs"]
