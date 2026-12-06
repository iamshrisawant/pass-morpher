#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

used="$(grep -o 'getElementById("[^"]*")' "$root/app.js" | sed 's/getElementById("//;s/")//' | sort -u)"
defined="$(grep -o 'id="[^"]*"' "$root/index.html" | sed 's/id="//;s/"//' | sort)"
missing="$(comm -23 <(printf '%s\n' "$used") <(printf '%s\n' "$defined"))"
if [ -n "$missing" ]; then
  echo "Missing element ids in index.html:" >&2
  echo "$missing" >&2
  exit 1
fi

echo "Running engine tests"
{
  cat "$root/tests/engine.stub.js"
  sed '/^init();$/d' "$root/app.js"
  cat "$root/tests/engine.test.js"
} > "$tmp/engine.js"
gjs "$tmp/engine.js"

echo "Running UI tests"
{
  cat "$root/tests/ui.stub.js"
  sed '/^init();$/d' "$root/app.js"
  cat "$root/tests/ui.test.js"
} > "$tmp/ui.js"
gjs "$tmp/ui.js"
