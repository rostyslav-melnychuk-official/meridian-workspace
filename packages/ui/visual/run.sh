#!/bin/sh
# Visual regression for the UI kit, local only (ADR-017, frontend-testing).
# Builds Storybook, then runs Playwright inside the official image pinned to the same version as
# @playwright/test. Pass --update-snapshots to accept intended changes, then commit the PNGs.
set -eu

cd "$(dirname "$0")/.."
ui_dir=$(pwd)
repo_root=$(cd ../.. && pwd)
version=$(node -p "require('@playwright/test/package.json').version")

pnpm exec storybook build --test --quiet

docker run --rm --init --ipc=host \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e CI=1 \
  -v "$repo_root:/work" \
  -w "/work/packages/ui/visual" \
  "mcr.microsoft.com/playwright:v$version-noble" \
  node ../node_modules/@playwright/test/cli.js test -c playwright.config.ts "$@"

echo "Report: $ui_dir/playwright-report/visual/index.html"
