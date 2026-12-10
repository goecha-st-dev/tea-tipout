# Tipout Studio v1.1.0

A local-first Tea Service tipout and settlement tool. React, TypeScript, Vite and shared UI components. No money is transferred by the app.

## Development

Use Node 24 (minimum 22.16).

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Use the [PR and release standards](docs/release-standards.md) and [promotion gates](docs/promotion-gates.md) for all changes.

## Current calculation rules

| Role | Calculated payout |
|---|---|
| Bussers | (number of bussers + 1)% of net sales by default |
| Hosts | 1% of net sales by default |
| Bartenders | 5% of eligible liquor sales by default, excluding tea-made cocktails; per-report rounding |
| Cocktail food runners | 5% of reported cocktail food sales by default |
| Tea runners | $0.90 per standard or upgraded tea item plus separately reported caviar service |
| Miscellaneous | Fixed amount, percentage of net sales, or quantity times unit amount |

Support percentages are adjustable. Explicitly absent roles have no calculated pool. All services use independent tea and cocktail food eligibility and hours; each pool is split equally unless its By hours option is selected. Previously saved services may recalculate when they include caviar or when independent rounding changes a cent. Standard signature and upgraded tea are separate POS quantities: add them to get total signature items. Existing saved services containing upgrades may recalculate under this correction; verify paperwork before paying. Separately reported caviar must not already be included in signature quantity.

Manual support overrides replace the suggested payout, including zero. Confirm changes before paying staff. Server pool equals reported card tips minus actual support payments, split equally or by server hours. Cash is outside this workflow.

The ordered waterfall assigns support payments, allowing at most two payers per support recipient. The optimizer attempts to absorb residual surplus through support and reduce split server receipts. Direct transfers reconcile to exact integer-cent take-home targets. Bounded optimization does not guarantee a globally optimal assignment. Checkout paperwork excludes incoming transfers; server totals show actual settlement and incoming payments separately.

## Workflow

1. Start or restore a service. Select employees worked today.
2. Enter each server's POS totals, tea and caviar quantities, cocktail exclusions, and hours if needed.
3. Review support categories, outlet names, rates, pool eligibility, and payouts.
4. Resolve linked validation errors. Review checkout and actual settlement separately.
5. Save to browser history, export a JSON backup, and share reports as supported by the device.

## Environments

- Develop: https://goecha-st-dev.github.io/tea-tipout/dev/
- Staging: https://goecha-st-dev.github.io/tea-tipout/staging/
- Production: https://goecha-st-dev.github.io/tea-tipout/

GitHub Actions verifies pull requests and pushes to all three branches. Pages assembles builds for all three branches. The Home screen, workflow header, and Settings & About identify the environment, package version and checked-out Git revision. Local builds are labeled Local; the full revision is available in Settings. Develop and Staging use their existing separate draft/history keys; the production keys remain unchanged. The three Pages paths share the same origin, so storage namespacing is not a security or access-control boundary. Use JSON export/import to intentionally transfer test data. Production promotion is a separate decision.

## Security and acceptance

Browser storage and exported JSON are not encrypted. Do not commit employee data or backups to a public repository. Duplicate names are warnings and records retain distinct IDs. Invalid inputs block finalizing and exporting settlement reports; secure backup validation rejects malformed input. CSV neutralizes formula injection. Native share and calculator availability depend on the device/browser; iPhone calculator shortcut requires setup.

Before approving staging: replay actual service JSON, verify all support and server amounts against paperwork, test backup recovery and environment separation, exercise exports on a physical phone, and conduct a first-time usability walkthrough. Automated tests do not establish legal or employer-policy compliance. Confirm the approved tipout policy before paying staff.

