# Refactor baseline (#236)

## Frozen reference
- Dev source: `e543022d2728f8e57a1f5eb47b661edb301e5d3a` (v1.1.0).
- [Verify](https://github.com/goecha-st-dev/tea-tipout/actions/runs/48737575633), [deployment and delivery verification](https://github.com/goecha-st-dev/tea-tipout/actions/runs/48737575631), [Browser QA before merge](https://github.com/goecha-st-dev/tea-tipout/actions/runs/48736411951): all passed. Live Dev HTML and JS checksums matched the tested build.
- Ordinary Verify build: JavaScript 569.54 kB (177.48 kB gzip), CSS 161.12 kB (27.42 kB gzip), background WebP 213.92 kB. These are Vite-reported decimal units, not device measurements.
- #248/#253 deferred into shared layout #240; do not merge the isolated draft.

## Architecture hypotheses to validate
- App owns navigation, while useTipoutService owns the undo timeline, persistence and memoized settlement. Measure before changing interfaces or adding memoization.
- Main imports five top-level stylesheets; feature styles add further cascade layers. Inventory CSS and backdrop-filter usage before consolidating.
- Native JSX controls in CategoryTabs and SupportPayoutModeControl overlap with shared Button. Native controls within accessible primitives may be legitimate; inventory is not a prohibition.
- Existing TypeScript strict settings and Prettier configuration are present; ESLint and CI formatting gates are absent (#252).

## Reproducible evidence
The separate Refactor baseline workflow captures source inventory (native JSX controls via TypeScript AST, CSS lines and backdrop declarations, dependency versions and test inventory), bundle bytes and gzip bytes, and 100 timed settlement and serialization samples after 20 warmups. It asserts the two-server synthetic service reconciles to 60000 cents tips, 10340 cents support, and 24830 cents take-home each. Browser evidence captures all workflow views and support panels at five Chromium widths and mobile WebKit 390px, ten measured navigation/edit actions per browser context and localStorage setItem timings. No real employee data or live user storage is used; QA directory replacement occurs only after the ordinary build and inventory.

For comparisons, run the same workflow and use the same fixture, runner/browser version, viewport and reduced-motion settings. Report median/p95 and raw sample counts. Archive artifacts internally; retention is 30 days. Existing Verify and Browser QA gates remain unchanged.

## Remaining measurement and acceptance
- Actual React commit timings need a separate isolated profiling build; production React timing cannot be inferred from these interaction measurements.
- DOM and backdrop-filter counts are structural indicators, not GPU paint/compositing times. A Chromium performance trace and physical iPhone Safari inspection are still needed for #244.
- Actual device storage and native share behavior remain physical-device checks (#115).
- Baseline profiling workflow must pass and its artifacts be inspected before claiming measured improvements. No numeric browser latency is claimed before execution. Existing Playwright coverage and release gates stay in place.
- Rollback: revert QA/docs-only PR. No runtime code, dependencies, formulas, storage or environment changes.
