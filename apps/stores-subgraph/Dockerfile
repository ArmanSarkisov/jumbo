# syntax=docker/dockerfile:1.7

FROM node:25-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /app
COPY package.json ./
RUN corepack enable && corepack install

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/opening-hours/package.json ./packages/opening-hours/package.json
COPY apps/stores-subgraph/package.json ./apps/stores-subgraph/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --filter @jumbo/stores-subgraph...

FROM deps AS build
COPY packages/opening-hours ./packages/opening-hours
COPY apps/stores-subgraph ./apps/stores-subgraph
RUN pnpm --filter @jumbo/opening-hours build
RUN pnpm --filter @jumbo/stores-subgraph build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm --filter @jumbo/stores-subgraph --prod deploy --legacy /prod/stores-subgraph

FROM node:25-alpine AS runner
ARG APP_VERSION=1.0.0
ARG BUILD_SHA=dev
ARG BUILD_DATE=""

LABEL org.opencontainers.image.title="jumbo-stores-subgraph" \
      org.opencontainers.image.description="Apollo Federation v2 GraphQL subgraph for Jumbo Store Locator" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${BUILD_SHA}" \
      org.opencontainers.image.created="${BUILD_DATE}"

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV APP_VERSION=${APP_VERSION}
ENV BUILD_SHA=${BUILD_SHA}

RUN addgroup -S nodejs && adduser -S subgraph -G nodejs
COPY --from=build --chown=subgraph:nodejs /prod/stores-subgraph ./

USER subgraph
EXPOSE 4000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-4000}/health" || exit 1

CMD ["node", "dist/index.js"]
