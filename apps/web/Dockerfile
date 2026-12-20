# syntax=docker/dockerfile:1.7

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
  pnpm install --frozen-lockfile --filter @jumbo/web...

FROM deps AS build
COPY packages/opening-hours ./packages/opening-hours
COPY apps/web ./apps/web
RUN pnpm --filter @jumbo/opening-hours build
RUN pnpm --filter @jumbo/web build

FROM node:25-alpine AS runner
ARG APP_VERSION=1.0.0
ARG BUILD_SHA=dev
ARG BUILD_DATE=""

LABEL org.opencontainers.image.title="jumbo-web" \
      org.opencontainers.image.description="Nuxt 4 SSR web application and GraphQL BFF for Jumbo Store Locator" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${BUILD_SHA}" \
      org.opencontainers.image.created="${BUILD_DATE}"

WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV NUXT_GRAPHQL_ENDPOINT=http://stores-subgraph:4000/graphql
ENV APP_VERSION=${APP_VERSION}
ENV BUILD_SHA=${BUILD_SHA}

RUN addgroup -S nodejs && adduser -S nuxt -G nodejs
COPY --from=build --chown=nuxt:nodejs /app/apps/web/.output ./.output

USER nuxt
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1

CMD ["node", ".output/server/index.mjs"]
