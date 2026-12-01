# Tea Tipout Studio · React + TypeScript MVP

A static, local-first Tea Service tipout calculator. Reusable React components and a pure TypeScript settlement engine allow a future API or database without rewriting the math. Designed for shadcn/ui's **Mira** compact visual style (`components.json` uses `base-mira`), Tailwind CSS v4, and Vite.

## Start locally

```bash
npm install
npm run dev
```

Open the localhost URL displayed by Vite. Requires Node 22.16+ (recommended: current Node LTS). `npm run test` checks the pure settlement engine; `npm run build` type-checks and builds static files into `dist/`.

No Docker, backend, authentication, API keys, external data services or database are required. You can deploy the **`dist/`** directory to GitLab Pages or another authorized static HTTPS host. To deploy under a path prefix, configure `base` in `vite.config.ts` or run `npm run build -- --base=/your-path/`.

## Actual calculation rules

| Position | Formula / distribution |
|---|---|
| Busser | `(number of bussers + 1)% × total net sales`, divided equally between bussers |
| Food runners | `(signature tea item quantity × $0.30) + (5% × (total food sales − signature tea sales))`, divided by **eligible hours** |
| Bartenders | `5% × (total liquor sales − excluded tea-made cocktail sales)`, divided by **eligible hours** |
| Hosts | `1% × total net sales`, divided by **eligible hours** |
| Server take-home | Total reported **card** tips minus **actual** (manually adjustable) support payments, divided equally by default or **server hours** on demand |

**Confirmed bar handoff:** Record the Ship Tavern → Churchill handoff time for reference. Enter each bartender's actual tea-service coverage hours. The time field does **not** automatically change the hours or estimate when sales were made.

**Food-runner rule needs real-world validation:** the tea item component is calculated as a direct 30 cents per item, *not* 30% of sales. This matches the example `58 × .30 = $17.40`. Verify the complete food-runner formula against your current paperwork before use.

**Settlement:** Each support employee's payout is assigned **whole** to one server. The algorithm starts with the largest support payouts, assigning them to the server with the most remaining tips after accounting for that server's target take-home. It then generates server-to-server transfers to hit each take-home target. It does **not** guarantee the mathematically fewest transfers. Some servers may need to **receive a transfer before** paying their assigned support employee. No money moves through this app.

**Manual overrides:** Leave a support payout field blank to calculate normally. Enter any nonnegative amount (including `0`) to override that individual recipient. The new support total automatically changes the final server pool and all reports. There is no extra-contribution tracking or automatic override redistribution.

## App workflow

1. **Reports:** Enter one POS report per tea server: net sales, card tips, food, liquor, tea item quantities and sales, excluded drink sales, and (if needed) server hours. You can add/remove excluded drink presets.
2. **Support & split:** Update the actual bartender handoff time (reference only), recipient names/outlets/eligible hours, and any manual payout overrides. Equal server take-home is default. Switch to hours if needed.
3. **Settle:** Review the total pool, who pays each support employee, transfers between servers, and every server's final take-home. Print reports or download CSV.
4. **History / backup:** Save a finalized snapshot to local browser history. Export/import JSON backup for safekeeping. **Do not put employees' financial data in public repositories.**

## Security and accuracy

- All calculations run locally in the browser. No fetch, external script tags, service worker, cookies, payment processing, or backend.
- Source includes no remote telemetry. The standard `npm install` step does connect to the package registry to retrieve dependencies; audit dependencies and use an approved registry when appropriate.
- Data remains on this browser via `localStorage` unless you export/share it. Browser data can be lost, and it's **not encrypted**. Do not use a shared computer or store sensitive information you don't have authorization to handle.
- Input validation blocks negative money, excessive support payouts, duplicate server names, and invalid report amounts. Currency is calculated in integer cents. CSV output neutralizes spreadsheet formula injection.
- The included Node unit tests exercise rounding, reconciliation, overrides, hour splits, and 1,000 randomized cases. **Tests are not proof of an approved tipout policy or that every browser works.** Check the resulting settlement against one real historical shift before paying anyone.
- Check employer rules and applicable tip-pooling law before production use.

## shadcn/ui Mira compatibility

`components.json` is configured with `base-mira` for future shadcn CLI additions. This ZIP contains **small, locally implemented Mira-inspired primitives** (`button`, `card`, `field`), not registry-generated exact shadcn components. They deliberately avoid making the MVP depend on Base UI/Radix. Once you have npm connectivity, you can install official registry primitives via the shadcn CLI and migrate components one by one. Treat that as a visual/component upgrade, not a change to the calculation engine.

## Future growth

`src/lib/settlement.ts` is pure and independent of React, persistence and UI. Future additions can introduce a .NET API, role-based logins and Postgres, or a Docker Compose stack, without changing the core formulas. Do **not** introduce Docker just to run the static MVP.
