/** Improve only the support instructions of a reconciled allocation.
 * Keep each donor's total support payment and every recipient's entitlement
 * unchanged. Never increase split recipients or change server transfers.
 * $1 is a preference, not a minimum entitlement or a validity rule.
 */
type SupportPlan = { paid: number[]; assignments: SupportAssignment[]; transfers: Transfer[] };
type Row = Map<string, SupportAssignment>;
const MIN_FRAGMENT_CENTS = 100;
const MAX_EXCHANGES = 20000;

const tinyFragments = (row: Row): number =>
  row.size > 1 ? [...row.values()].filter(p => p.cents < MIN_FRAGMENT_CENTS).length : 0;
const split = (row: Row): number => Number(row.size > 1);
const amount = (row: Row, donor: string): number => row.get(donor)?.cents ?? 0;

export function preferPracticalSupportSplits(plan: SupportPlan): SupportPlan {
  const rows = new Map<string, Row>();
  const donorOrder = new Map<string, number>();
  for (const payment of plan.assignments) {
    const row = rows.get(payment.employeeId) ?? new Map<string, SupportAssignment>();
    // The allocator guarantees positive integer cents and at most two distinct payers.
    // Retain the original plan rather than trying to repair malformed input.
    if (!Number.isSafeInteger(payment.cents) || payment.cents <= 0 ||
        row.has(payment.serverId) || row.size >= 2) return plan;
    row.set(payment.serverId, payment);
    rows.set(payment.employeeId, row);
    if (!donorOrder.has(payment.serverId)) donorOrder.set(payment.serverId, donorOrder.size);
  }
  let remainingTiny = [...rows.values()].reduce((n, row) => n + tinyFragments(row), 0);
  if (!remainingTiny) return plan;

  let attempts = 0;
  let improved = false;
  // Move x cents from donor A to B for recipient P and simultaneously move
  // x cents from B to A for Q. The four changes cancel at both margins.
  // Candidate breakpoints cover zero, $1 and their adjacent integer cents.
  // A bounded, deterministic local search is deliberately not a global solver.
  const exchange = (p: Row, q: Row, a: SupportAssignment, b: SupportAssignment, x: number): [Row, Row] => {
    const nextP = new Map(p), nextQ = new Map(q);
    const change = (row: Row, donor: SupportAssignment, delta: number) => {
      const cents = amount(row, donor.serverId) + delta;
      if (!cents) row.delete(donor.serverId);
      else {
        const recipient = row.values().next().value as SupportAssignment | undefined;
        // A row can be temporarily empty when its only payment is moved.
        const identity = recipient ?? (row === nextP ? a : b);
        row.set(donor.serverId, {
          ...identity, serverId: donor.serverId, serverName: donor.serverName, cents,
        });
      }
    };
    change(nextP, a, -x); change(nextP, b, x);
    change(nextQ, b, -x); change(nextQ, a, x);
    return [nextP, nextQ];
  };

  search: while (remainingTiny > 0 && attempts < MAX_EXCHANGES) {
    for (const [pId, p] of rows) {
      if (!tinyFragments(p)) continue;
      for (const [qId, q] of rows) {
        if (pId === qId) continue;
        const oldTiny = tinyFragments(p) + tinyFragments(q);
        const oldSplits = split(p) + split(q);
        for (const a of p.values()) for (const b of q.values()) {
          if (a.serverId === b.serverId) continue;
          const max = Math.min(a.cents, b.cents);
          const thresholds = [
            1, max, a.cents, b.cents,
            a.cents - MIN_FRAGMENT_CENTS, b.cents - MIN_FRAGMENT_CENTS,
            MIN_FRAGMENT_CENTS - amount(p, b.serverId),
            MIN_FRAGMENT_CENTS - amount(q, a.serverId),
          ];
          const candidates = [...new Set(thresholds.flatMap(n => [n - 1, n, n + 1]))]
            .filter(n => n > 0 && n <= max).sort((x, y) => x - y);
          for (const x of candidates) {
            if (++attempts > MAX_EXCHANGES) break search;
            const [nextP, nextQ] = exchange(p, q, a, b, x);
            if (nextP.size > 2 || nextQ.size > 2 ||
                split(nextP) + split(nextQ) > oldSplits) continue;
            const nextTiny = tinyFragments(nextP) + tinyFragments(nextQ);
            if (nextTiny >= oldTiny) continue;
            rows.set(pId, nextP); rows.set(qId, nextQ);
            remainingTiny -= oldTiny - nextTiny;
            improved = true;
            continue search;
          }
        }
      }
    }
    break;
  }
  if (!improved) return plan;
  const assignments = [...rows.values()].flatMap(row => [...row.values()]
    .sort((a, b) => donorOrder.get(a.serverId)! - donorOrder.get(b.serverId)!));
  return { ...plan, assignments };
}
