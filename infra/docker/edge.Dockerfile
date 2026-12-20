# syntax=docker/dockerfile:1
# edge (ADR-006, ADR-009, ADR-011): Caddy with the web app's build baked in. The only container
# the Cloudflare Tunnel reaches: it serves the SPA and proxies /api to gateway. Build from the
# repo root:
#   docker build -f infra/docker/edge.Dockerfile .
# The build is static files only: no secrets, no vault content.

ARG NODE_IMAGE=node:24.24.0-trixie-slim
ARG CADDY_IMAGE=caddy:2.11-alpine

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    TURBO_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

# Only the workspace packages the web app depends on, split so installs cache on manifests.
FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.17 prune @meridian/web --docker

FROM base AS builder
COPY --from=pruner /repo/out/json/ ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=pruner /repo/out/full/ ./
RUN pnpm turbo run build --filter=@meridian/web

FROM ${CADDY_IMAGE} AS runtime
COPY infra/compose/Caddyfile /etc/caddy/Caddyfile
COPY --from=builder /repo/apps/web/dist /srv
# Non-root; Caddy writes only to /data and /config (tmpfs or volumes, owned by this user).
RUN mkdir -p /data /config && chown 1000:1000 /data /config
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=2s --timeout=3s --retries=30 \
  CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]
