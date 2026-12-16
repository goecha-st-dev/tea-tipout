# Safe lint rollout (#252)

## Reference
- Verified Dev source: `e10e3892bed876f3dc5f89c5d5482851ab78be05`.
- [Verify](https://github.com/goecha-st-dev/tea-tipout/actions/runs/48819742042) and [live delivery](https://github.com/goecha-st-dev/tea-tipout/actions/runs/48819742424) passed after baseline #254.
- #236 remains open for direct rendering and physical device measurements.

## Phase A: diagnostics only
Candidate versions are explicitly pinned for testing, not adopted yet. The isolated workflow tests the project's minimum declared Node 22.16.0 and CI Node 24, existing npm ci, registry engines/peers, strict peer resolution, ESLint and Prettier diagnostics, and an intentionally invalid JS probe. The isolated lockfile is evidence, not a replacement for the application's lockfile. Current required CI and application dependencies are untouched.

Rule scope: JS correctness, TypeScript recommended correctness rules except existing compiler-owned unused/undefined checks, type imports, basic React Hooks and JSX accessibility. Prettier owns formatting. No automatic fixes. Compiler-related React rules and import ordering need review before enforcement; do not introduce rules that invalidate legitimate shared primitives or force incidental source rewrites. Native JSX inventory is not a blanket violation.

## Phase B: reviewed enforcement
- Inspect both diagnostic reports. Resolve configuration problems before classifying code findings.
- Confirm exact package versions and vulnerability/peer compatibility; generate a clean root dev-only dependency lock and review against current lock. Do not add runtime packages or upgrade unrelated dependencies.
- Separate safe fixes and formatting-only changes from functional issues; document precise temporary debt exceptions with follow-up issues and no-new-violations enforcement.
- Add lint and lint:fix scripts; use existing Verify job/status; enforce lint and format only once baseline is green. Keep existing unit, financial, build and browser QA gates.
- Test good and deliberately invalid TS/TSX/JS samples, validate unchanged runtime and backup/export behavior, deploy Dev only and verify delivery.
- No blanket eslint --fix or prettier --write . No staging/main promotion.

The diagnostic workflow is not a passing application lint gate. Exit code 1 for existing findings is expected and reported; configuration failures fail the diagnostic job. Both environment results must be reviewed before selecting final pins.
