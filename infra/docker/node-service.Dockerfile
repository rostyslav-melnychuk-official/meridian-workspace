# syntax=docker/dockerfile:1
# One image per Node service (ADR-001, ADR-013): pruned to the packages the service needs,
# multi-stage, non-root, with a healthcheck. Build from the repo root:
#   docker build -f infra/docker/node-service.Dockerfile --build-arg APP=identity .
# Never put secrets or vault content in an image: config comes from the environment at runtime.

ARG NODE_IMAGE=node:24.24.0-trixie-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    TURBO_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

# Only the workspace packages APP depends on, split so dependency installs cache on manifests.
FROM base AS pruner
ARG APP
COPY . .
RUN pnpm dlx turbo@2.11.17 prune "@meridian/${APP}" --docker

FROM base AS builder
ARG APP
COPY --from=pruner /repo/out/json/ ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=pruner /repo/out/full/ ./
# @meridian/contracts generates from proto/, which isn't a workspace package.
COPY proto ./proto
RUN pnpm turbo run build --filter="@meridian/${APP}"
# A self-contained copy of the app with production dependencies only.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm deploy --filter="@meridian/${APP}" --prod /out
# Services with a database: fetch Prisma's schema engine now, so the migrate job needs no network.
RUN if [ -f /out/prisma.config.ts ]; then cd /out && ./node_modules/.bin/prisma --version; fi

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Owned by root and only readable by the node user: the service can't modify its own code.
COPY --from=builder /out ./
USER node
EXPOSE 3000 50051
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=6 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.HTTP_PORT || 3000) + '/readyz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Telemetry must load before the app (ADR-010).
CMD ["node", "--import", "./dist/instrumentation.js", "dist/main.js"]
