# Shared disclosure architecture

## Pattern

Use `WorkspaceDisclosure` for an ordinary titled section, with either local state (`defaultOpen`) or controlled state (`open` and `onToggle`). For a card with an existing editable title or custom header, compose `WorkspaceDisclosureRoot`, `WorkspaceDisclosureHeader` where appropriate, `WorkspaceDisclosureToggle`, and `WorkspaceDisclosurePanel`. Keep independent actions outside the trigger. Use `BulkDisclosureActions` for coordinated expand/collapse.

## Lifecycle

Use `printSafe` only for panels that must remain mounted in the DOM for print or existing editing state. Preserve each feature's screen visibility selector and print stylesheet. Ordinary roster panels use the underlying Base UI lifecycle; do not mount hidden employee pickers. Do not put a form or action button inside a disclosure trigger.

## Existing surfaces

| Surface | Shared pattern | Initial state / notes |
| --- | --- | --- |
| Service totals (Support) | WorkspaceDisclosure | Locally collapsed |
| Runner calculation details | WorkspaceDisclosure | Locally collapsed |
| Excluded cocktail catalog | WorkspaceDisclosure | Controlled view/edit/closed; Edit stays independent |
| Employee roster and role groups | Composed root/header/toggle/panel | Controlled; counts, Add and bulk controls independent |
| POS server reports | Composed root/toggle/print-safe panel | Controlled; editable name and two collapse triggers |
| Settlement sections | WorkspaceDisclosure | Controlled; bulk actions |
| Individual server receipts | Composed root/toggle/print-safe panel | Controlled; printable details |
| Support payout checklist | Static content within Settlement disclosure | No new collapse behavior |
| History and Settings | Static cards/sections | No new collapse behavior |
| More service actions | Native action popover, not a section disclosure | Outside-click and action dismissal retained |

All share the existing theme and button/focus tokens. Financial calculations and field IDs remain unchanged. Audit is based on the current feature files inspected; real-device acceptance remains #115.
