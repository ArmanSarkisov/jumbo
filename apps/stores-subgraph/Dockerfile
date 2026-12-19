# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.30.1 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/opening-hours/package.json ./packages/opening-hours/package.json
COPY apps/stores-subgraph/package.json ./apps/stores-subgraph/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN pnpm install --frozen-lockfile --filter @jumbo/stores-subgraph...

FROM deps AS build
COPY packages/opening-hours ./packages/opening-hours
COPY apps/stores-subgraph ./apps/stores-subgraph
RUN pnpm --filter @jumbo/opening-hours build
RUN pnpm --filter @jumbo/stores-subgraph build
RUN pnpm --filter @jumbo/stores-subgraph --prod deploy --legacy /prod/stores-subgraph
RUN cp -r /app/apps/stores-subgraph/dist /prod/stores-subgraph/dist \
  && cp -r /app/apps/stores-subgraph/data /prod/stores-subgraph/data

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0

RUN addgroup -S nodejs && adduser -S subgraph -G nodejs
COPY --from=build --chown=subgraph:nodejs /prod/stores-subgraph ./

USER subgraph
EXPOSE 4000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1

CMD ["node", "dist/index.js"]
