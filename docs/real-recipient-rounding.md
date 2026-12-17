# Real-recipient rounding policy (#250)

## Proposed version 2 for new services

No synthetic support employee. Preserve each role's configured formula, independent runner eligibility, manual payout controls, integer cents and actual server reconciliation.

- Ordinary calculated support pools: allocate all cents to eligible people by largest remainder. For an equally shared $10.03 across four recipients, the real payouts are $2.51, $2.51, $2.51 and $2.50.
- Explicit Equal pay: exact equality takes priority over exhausting a non-divisible formula pool. The same example pays $2.50 each; the $0.03 remains in the server take-home pool. This is a proposed exception to full formula-pool distribution and requires product-owner acceptance before merge. It does not change configured rates. Explicit manual amounts remain exact, and fixed-pool adjustments preserve the actual payout total.
- Shared miscellaneous pools use largest remainder; independent tea/cocktail pools never award cents to an ineligible recipient. Multiple pools are rounded independently, not blended or paid to a fake employee.
- Server take-home uses largest remainder, with stable pseudo-random tie order derived from the per-service seed and employee IDs. With two equal servers and $190.01 left, one receives $95.01 and the other $95.00. Zero-weight servers receive no extra cent. If the seeded tie produces no feasible allocation, retry the original deterministic tie order. Never reroll on render/export/reload.
- With no support recipients, the existing absent-role and validation rules remain unchanged; all legitimate remaining tips are allocated to real servers.

## Compatibility and release

New and editable services use version 2 and store their seed. Resumed drafts and imported active services adopt the current rounding and practical split policies; legacy seeds are derived deterministically from the original service date and sorted server IDs, then persisted. Existing manual payout amounts, inputs and configured rates are retained; obsolete manual rounding reserves no longer create a recipient. The app discloses recalculation before import or opening a historical copy, and notifies on draft resume. Review amounts before checkout. Archived history retains the original calculation policy, including historical receipts, without rewriting past settlements. Backup validation rejects malformed version/seed values. Receipt, CSV and PDF consume the same calculated assignments.

A pre-v2 build does not recognize version 2. Before rollback, export and preserve backups; use a reviewed compatibility patch that preserves version-2 calculations for records already created rather than reverting to a reader that rejects the new format. No production promotion without explicit authorization and passed checks.
