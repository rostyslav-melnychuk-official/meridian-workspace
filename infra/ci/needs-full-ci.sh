#!/usr/bin/env bash
# Prints `true` when the changes between BASE and HEAD need the slow CI jobs (Testcontainers and
# system e2e), and `false` when every changed file is documentation, specs or Claude settings
# (ADR-012). With no usable BASE (first push, force push, manual run) it prints `true`.
#
#   infra/ci/needs-full-ci.sh <base-sha>      e.g. infra/ci/needs-full-ci.sh HEAD~1
#
# The list names what is safe to skip, so a new folder gets the full CI until it is added here.
# Nothing listed may end up in an image or be read by a test in those jobs.
set -euo pipefail

skippable='^(docs/|openspec/|\.claude/|[^/]+\.md$)'

base="${1:-}"
if [[ -z "$base" || "$base" =~ ^0+$ ]] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  echo true
  exit 0
fi

# --no-renames lists both paths of a moved file, so moving code into docs/ still counts as code.
changed_files="$(git diff --name-only --no-renames "$base" HEAD)"

if [[ -n "$changed_files" ]] && ! grep -qvE "$skippable" <<<"$changed_files"; then
  echo false
else
  echo true
fi
