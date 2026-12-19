# syntax=docker/dockerfile:1.7
# Convenience single-container Dockerfile for quick evaluation:
#   docker build -t jumbo-store-locator .
#   docker run -p 3000:3000 jumbo-store-locator
#
# For isolated multi-container deployment (one process per container), use:
#   docker compose up --build

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NUXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@12.30.1 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/opening-hours/package.json ./packages/opening-hours/package.json
COPY apps/stores-subgraph/package.json ./apps/stores-subgraph/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY packages ./packages
COPY apps ./apps
COPY docker ./docker
RUN pnpm build
RUN pnpm --filter @jumbo/stores-subgraph --prod deploy --legacy /prod/stores-subgraph
RUN cp -r /app/apps/stores-subgraph/dist /prod/stores-subgraph/dist \
  && cp -r /app/apps/stores-subgraph/data /prod/stores-subgraph/data

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV SUBGRAPH_PORT=4000

RUN addgroup -S nodejs && adduser -S appuser -G nodejs
COPY --from=build --chown=appuser:nodejs /prod/stores-subgraph ./stores-subgraph
COPY --from=build --chown=appuser:nodejs /app/apps/web/.output ./web/.output
COPY --from=build --chown=appuser:nodejs /app/docker/start-all.mjs ./start-all.mjs

USER appuser
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "start-all.mjs"]
