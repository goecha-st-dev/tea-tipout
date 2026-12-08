# Playwright end-to-end QA

The Browser QA workflow retains the five-viewport layout suite and adds a separate Playwright Test job with desktop Chromium, mobile Chromium and mobile WebKit. The recorded E2E job substitutes synthetic built-in employee labels in its isolated checkout before building. It preserves directory merge and migration behavior. It uses a synthetic employee directory and synthetic transactions only. Browser projects are emulation, not physical iPhone Safari tests.

## Review from a phone

1. Open the pull request Checks tab or the corresponding Browser QA Actions run.
2. Read the run Summary for pass/fail counts by browser, tested commit and direct evidence download links. No ZIP extraction is needed for this overview. Inspect the service-e2e job log for named test steps.
3. Download the synthetic-e2e-html-report artifact. The HTML report is an archive; extract the complete folder before opening index.html in a browser. Video, screenshot and trace references require the accompanying files.
4. The synthetic-e2e-browser-evidence artifact contains recordings, screenshots and trace ZIPs. Videos can be opened by a compatible player. Use the Playwright Trace Viewer locally with the isolated Playwright CLI to inspect traces.

The artifacts are retained for seven days. Direct iPhone HTML/video/trace viewing is not yet verified; Safari may restrict opening a report from Files. No Pages report publication in this phase. Do not upload traces or report archives to an external service: browser traces may contain the bundled application assets even when source inclusion is disabled. Never run this workflow using real service backups or a logged-in personal browser profile.

## Run locally

Install browser tooling outside the application dependency tree, link it under qa/node_modules, build the app, then run the CLI with the config:

```sh
npm ci
node qa/sanitize-presets.mjs
npm run build
QA_TOOLS="$(mktemp -d)"
npm install --prefix "$QA_TOOLS" --no-save --no-package-lock @playwright/test@1.51.1
ln -s "$QA_TOOLS/node_modules" qa/node_modules
"$QA_TOOLS/node_modules/.bin/playwright" install chromium webkit
"$QA_TOOLS/node_modules/.bin/playwright" test --config qa/playwright.config.mjs
"$QA_TOOLS/node_modules/.bin/playwright" show-report qa/playwright-report
```

Run only in a disposable checkout: the sanitizer modifies src/lib/employee-presets.ts locally. Never deploy or commit that modified source. Remove the checkout and temporary tools when done. Linux may need browser system dependencies (install --with-deps). QA uses an isolated local preview server, not the public site. CI records the checked-out commit; the recorded preview has the QA-only directory-label substitution. The ordinary Verify and support-layout jobs use the unmodified source. Native iOS sharing and device acceptance remain separate tests (#115); the E2E suite exercises browser download fallback, not actual OS share sheets.
