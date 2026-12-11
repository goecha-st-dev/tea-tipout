#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export CI=true

# Keep the application startup independent from Playwright's config loader.
# The existing layout suite uses this same bounded preview readiness pattern.
node --experimental-strip-types qa/prepare-fixture.mjs
cli=qa/node_modules/@playwright/test/cli.js
echo "Node: $(node --version)"
timeout --kill-after=5s 30s node "$cli" --version
echo 'Discovering the three browser test projects...'
timeout --kill-after=5s 60s node "$cli" test --config qa/playwright.config.mjs --list --reporter=list | tee qa/discovery.log
for project in desktop-chromium mobile-chromium mobile-webkit; do
  grep -F "[$project]" qa/discovery.log >/dev/null || { echo "Missing test project: $project"; exit 1; }
done

npm run preview -- --host 127.0.0.1 --port 4174 --strictPort > qa/preview.log 2>&1 &
preview_pid=$!
cleanup() {
  kill "$preview_pid" 2>/dev/null || true
  echo 'Preview log:'
  tail -n 30 qa/preview.log || true
}
trap cleanup EXIT
for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:4174/ > /dev/null; then break; fi
  kill -0 "$preview_pid" 2>/dev/null || { echo 'Preview process exited early'; exit 1; }
  sleep 1
done
curl --fail --silent http://127.0.0.1:4174/ > /dev/null
echo 'Preview ready; starting end-to-end tests.'
timeout --signal=TERM --kill-after=15s 420s node "$cli" test --config qa/playwright.config.mjs
