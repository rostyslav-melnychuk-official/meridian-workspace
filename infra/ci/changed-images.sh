#!/usr/bin/env bash
# Prints, as a JSON array, the images whose code or dependencies changed between BASE and HEAD
# (ADR-012: on main, only changed services get a new image). With no usable BASE (first push,
# force push, manual run), every image is listed.
#
#   infra/ci/changed-images.sh <base-sha>      e.g. infra/ci/changed-images.sh HEAD~1
#
# Workspace dependencies come from `turbo ls --affected`, which includes dependents: a change in
# packages/service-kit lists every service. Files Turbo doesn't attribute to a package (proto/,
# Dockerfiles, the Caddyfile, root manifests) are matched by path below.
set -euo pipefail

all=(edge gateway identity game)

# The workspace package an image is built from.
package() { if [[ "$1" == edge ]]; then echo @meridian/web; else echo "@meridian/$1"; fi; }

print() { printf '%s\n' "$@" | jq -R . | jq -cs .; }

base="${1:-}"
if [[ -z "$base" || "$base" =~ ^0+$ ]] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  print "${all[@]}"
  exit 0
fi

changed_files="$(git diff --name-only "$base" HEAD)"
changed() { grep -qE "$1" <<<"$changed_files"; }

# Anything every image is built from.
if changed '^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|turbo\.json|\.nvmrc)$'; then
  print "${all[@]}"
  exit 0
fi

affected="$(TURBO_SCM_BASE="$base" TURBO_SCM_HEAD=HEAD pnpm --silent turbo ls --affected --output=json |
  jq -r '.packages.items[].name')"

images=()
for image in "${all[@]}"; do
  if grep -qxF "$(package "$image")" <<<"$affected"; then
    images+=("$image")
  elif [[ "$image" == edge ]] && changed '^infra/(docker/edge\.Dockerfile|compose/Caddyfile)$'; then
    images+=("$image")
  elif [[ "$image" != edge ]] && changed '^(proto/|infra/docker/node-service\.Dockerfile$)'; then
    images+=("$image")
  fi
done

if ((${#images[@]} == 0)); then echo '[]'; else print "${images[@]}"; fi
