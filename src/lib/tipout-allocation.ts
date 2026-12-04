/**
 * Whole-payout packing across support and server recipients.
 * Keep the reconciled waterfall as a fallback. Only replace it with a
 * strictly better plan; search limits are deterministic, not time-based.
 * No money moves here. All amounts are integer cents.
 */
type Server = { id: string; name: string; tips: number };
type Plan = { paid: number[]; assignments: SupportAssignment[]; transfers: Transfer[] };
type Obligation = { index: number; kind: 'support' | 'server'; amount: number };
type Payment = { donor: number; obligation: Obligation; cents: number };

const splitCount = (ids: readonly string[]): number => {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.values()].filter(n => n > 1).length;
};

type AllocationPriority = 'overall' | 'server-first';
const score = (plan: Plan, priority: AllocationPriority): number[] => {
  const support = splitCount(plan.assignments.map(row => row.employeeId));
  const servers = splitCount(plan.transfers.map(row => row.toId));
  return [priority === 'server-first' ? servers : support + servers, support, plan.assignments.length + plan.transfers.length];
};
const better = (a: number[], b: number[]): boolean =>
  a[0]! < b[0]! || (a[0] === b[0] && (a[1]! < b[1]! ||
    (a[1] === b[1] && a[2]! < b[2]!)));

export function optimizeTipoutSheets(
  servers: readonly Server[], targets: readonly number[],
  recipients: readonly CalculatedEmployee[], fallback: Plan, priority: AllocationPriority = 'overall',
): Plan {
  if (servers.length !== targets.length || !servers.length ||
      new Set(servers.map(s => s.id)).size !== servers.length ||
      new Set(recipients.map(r => r.id)).size !== recipients.length ||
      servers.some(s => !Number.isSafeInteger(s.tips) || s.tips < 0) ||
      targets.some(t => !Number.isSafeInteger(t) || t < 0) ||
      recipients.some(r => !Number.isSafeInteger(r.actualCents) || r.actualCents < 0)) return fallback;

  const balances = servers.map((s, i) => s.tips - targets[i]!);
  const capacity = balances.map(n => Math.max(0, n));
  const obligations: Obligation[] = [
    ...recipients.map((r, index): Obligation => ({ index, kind: 'support', amount: r.actualCents })),
    ...balances.map((n, index): Obligation => ({ index, kind: 'server', amount: Math.max(0, -n) })),
  ].filter(r => r.amount > 0).sort((a, b) =>
    (priority === 'server-first' ? Number(b.kind === 'server') - Number(a.kind === 'server') : 0) ||
    b.amount - a.amount || Number(a.kind === 'server') - Number(b.kind === 'server') || a.index - b.index);
  const available = capacity.reduce((sum, n) => sum + n, 0);
  const required = obligations.reduce((sum, r) => sum + r.amount, 0);
  if (!Number.isSafeInteger(available) || available !== required ||
      !obligations.length || obligations.length > 60 || servers.length > 40) return fallback;

  let best = fallback;
  let bestScore = score(fallback, priority);
  const optimal = () => bestScore[0] === 0 && (priority === 'server-first' || bestScore[2] === obligations.length);
  if (optimal()) return best;

  const payments: Payment[] = [];
  const remaining = [...capacity];
  let attempts = 0;
  const budget = 15000;

  const complete = () => {
    const candidate: Plan = { paid: servers.map(() => 0), assignments: [], transfers: [] };
    for (const { donor, obligation, cents } of payments) {
      const server = servers[donor]!;
      if (obligation.kind === 'support') {
        const employee = recipients[obligation.index]!;
        candidate.paid[donor]! += cents;
        candidate.assignments.push({
          employeeId: employee.id, employeeName: employee.name, role: employee.role,
          serverId: server.id, serverName: server.name, cents,
        });
      } else {
        candidate.transfers.push({ fromId: server.id, toId: servers[obligation.index]!.id, cents });
      }
    }
    const recipientOrder = new Map(recipients.map((r, i) => [r.id, i]));
    const serverOrder = new Map(servers.map((s, i) => [s.id, i]));
    candidate.assignments.sort((a, b) => recipientOrder.get(a.employeeId)! - recipientOrder.get(b.employeeId)! ||
      serverOrder.get(a.serverId)! - serverOrder.get(b.serverId)!);
    candidate.transfers.sort((a, b) => serverOrder.get(a.fromId)! - serverOrder.get(b.fromId)! ||
      serverOrder.get(a.toId)! - serverOrder.get(b.toId)!);
    const candidateScore = score(candidate, priority);
    if (better(candidateScore, bestScore)) {
      best = candidate;
      bestScore = candidateScore;
    }
  };

  // Fill the largest outstanding obligation first, considering every
  // distinct available balance. Prefer exact/whole fits, then partial
  // payments. Backtracking allows smaller obligations to share a sheet.
  const visit = (index: number, need: number, payerCount: number, splits: number, supportSplits: number): void => {
    if (++attempts > budget || optimal() || splits > bestScore[0]! ||
        (splits === bestScore[0] && supportSplits > bestScore[1]!)) return;
    if (index === obligations.length) { complete(); return; }
    const obligation = obligations[index]!;
    const candidates = remaining.map((amount, donor) => ({ amount, donor }))
      .filter(r => r.amount > 0 &&
        !(obligation.kind === 'support' && payerCount === 1 && r.amount < need))
      .sort((a, b) => {
        const aFits = a.amount >= need, bFits = b.amount >= need;
        return Number(bFits) - Number(aFits) ||
          (aFits && bFits ? a.amount - b.amount : b.amount - a.amount) || a.donor - b.donor;
      });
    const seen = new Set<number>();
    for (const { amount, donor } of candidates) {
      if (seen.has(amount)) continue;
      seen.add(amount);
      const cents = Math.min(amount, need);
      const extraSplit = payerCount === 1 ? 1 : 0;
      const prioritySplit = priority === 'server-first' && obligation.kind === 'support' ? 0 : extraSplit;
      remaining[donor]! -= cents;
      payments.push({ donor, obligation, cents });
      if (cents === need) {
        visit(index + 1, obligations[index + 1]?.amount ?? 0, 0,
          splits + prioritySplit, supportSplits + (obligation.kind === 'support' ? extraSplit : 0));
      } else {
        visit(index, need - cents, payerCount + 1,
          splits + prioritySplit, supportSplits + (obligation.kind === 'support' ? extraSplit : 0));
      }
      payments.pop();
      remaining[donor]! += cents;
      if (attempts > budget || optimal()) break;
    }
  };
  visit(0, obligations[0]!.amount, 0, 0, 0);
  return best;
}

/** Keep the reconciled original waterfall when each receiving server has one payer.
 * Only search a different support allocation to reduce actual split server receipts.
 * Historical explicit optimizer plans cannot reintroduce a split the waterfall avoided.
 * A split can be unavoidable under the existing no-relay and two-support-payer constraints.
 */
export function preferSinglePayerPlan(
  servers: readonly Server[], targets: readonly number[], recipients: readonly CalculatedEmployee[],
  waterfall: Plan, version?: 2,
): Plan {
  const splits = (plan: Plan) => splitCount(plan.transfers.map(row => row.toId));
  const legacy = version === 2 ? optimizeTipoutSheets(servers, targets, recipients, waterfall) : waterfall;
  const baseline = splits(legacy) <= splits(waterfall) ? legacy : waterfall;
  if (!splits(baseline)) return baseline;
  const candidate = optimizeTipoutSheets(servers, targets, recipients, baseline, 'server-first');
  return splits(candidate) < splits(baseline) ? candidate : baseline;
}
