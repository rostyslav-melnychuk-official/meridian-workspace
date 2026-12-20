#!/usr/bin/env sh
# Fail if proto/ breaks a contract compared with the base branch (ADR-004).
# BUF_BREAKING_AGAINST: git ref to compare with (default: main, else origin/main).
set -eu

ref="${BUF_BREAKING_AGAINST:-main}"
if ! git rev-parse --verify --quiet "$ref^{commit}" >/dev/null; then
  ref="origin/$ref"
fi

if ! git cat-file -e "$ref:proto/buf.yaml" 2>/dev/null; then
  echo "buf breaking: $ref has no proto/buf.yaml yet, so there is nothing to break."
  exit 0
fi

against="$(mktemp -d)"
trap 'rm -rf "$against"' EXIT
git archive "$ref" proto | tar -x -C "$against"

buf breaking proto --against "$against/proto"
