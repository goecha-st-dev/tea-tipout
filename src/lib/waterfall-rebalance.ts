import { directTransfers } from './transfers.ts';

type WaterfallServer = { id: string; name: string; tips: number };
type Waterfall = { paid: number[]; assignments: SupportAssignment[] };
const splitCount = (transfers: readonly Transfer[]): number => {
  const counts = new Map<string, number>();
  for (const transfer of transfers) counts.set(transfer.toId, (counts.get(transfer.toId) ?? 0) + 1);
  return [...counts.values()].filter(count => count > 1).length;
};

/**
 * Preserve the ordered support waterfall unless a small reassignment improves
 * server settlement. A smaller surplus can pay an existing support obligation,
 * freeing another server to cover one receiving server's entire balance.
 * Never change a support recipient's amount, take-home target or two-payer cap.
 * No relay transfers. The bounded search is a preference, not a global guarantee.
 */
export function rebalanceWaterfall(
  servers: readonly WaterfallServer[], targets: readonly number[], original: Waterfall,
): Waterfall & { transfers: Transfer[] } {
  const balancesFor = (paid: readonly number[]) => servers.map((server,i) => ({
    id: server.id, balance: server.tips - targets[i]! - paid[i]!,
  }));
  let best = { ...original, transfers: directTransfers(balancesFor(original.paid)) };
  if (!splitCount(best.transfers) || !original.assignments.length) return best;
  const indices = new Map(servers.map((server,i) => [server.id,i]));
  // The original list establishes the recipient hierarchy, even after moving a payer.
  const recipientOrder = new Map<string,number>();
  original.assignments.forEach((row,i) => { if (!recipientOrder.has(row.employeeId)) recipientOrder.set(row.employeeId,i); });
  let attempts = 0;
  const maxAttempts = 24;
  while (attempts < maxAttempts && splitCount(best.transfers) > 0) {
    const base = best;
    const baseSplits = splitCount(base.transfers);
    const balances = balancesFor(base.paid);
    const receivers = balances.filter(row => row.balance < 0 &&
      base.transfers.filter(transfer => transfer.toId === row.id).length > 1);
    let improved = false;
    for (const receiver of receivers) {
      const need = -receiver.balance;
      // Include a server whose surplus was entirely consumed by support.
      const candidates = balances.map((row,i) => ({ ...row,i }))
        .filter(row => row.balance >= 0 && row.balance < need && row.balance + base.paid[row.i]! >= need)
        .sort((a,b) => b.balance-a.balance || a.i-b.i);
      for (const candidate of candidates) {
        if (attempts++ >= maxAttempts) break;
        const paid = [...base.paid];
        const assignments = base.assignments.map(row => ({ ...row }));
        let missing = need - candidate.balance;
        const otherPayers = new Set(base.transfers.filter(t => t.toId === receiver.id).map(t => t.fromId));
        const small = balances.map((row,i) => ({ ...row,i }))
          .filter(row => row.i !== candidate.i && row.balance > 0)
          .sort((a,b) => Number(otherPayers.has(b.id))-Number(otherPayers.has(a.id)) || a.balance-b.balance || a.i-b.i);
        // Start with the last existing support payments, leaving earlier
        // waterfall assignments intact when possible.
        const sourceRows = assignments.filter(row => row.serverId === candidate.id).reverse();
        for (const donor of small) {
          for (const row of sourceRows) {
            const available = servers[donor.i]!.tips - targets[donor.i]! - paid[donor.i]!;
            if (missing <= 0 || available <= 0) break;
            if (row.cents <= 0) continue;
            const group = assignments.filter(item => item.employeeId === row.employeeId && item.cents > 0);
            const existing = group.find(item => item.serverId === donor.id);
            const amount = Math.min(missing,available,row.cents);
            // A partial move must not introduce a third payer. A whole move
            // replaces the source payer and an existing payer can take more.
            if (!existing && group.length >= 2 && amount < row.cents) continue;
            row.cents -= amount;
            if (existing) existing.cents += amount;
            else assignments.push({ ...row, serverId: donor.id, serverName: servers[donor.i]!.name, cents: amount });
            paid[candidate.i]! -= amount;
            paid[donor.i]! += amount;
            missing -= amount;
          }
          if (missing <= 0) break;
        }
        if (missing > 0) continue;
        const transfers = directTransfers(balancesFor(paid));
        const splits = splitCount(transfers);
        if (splits >= baseSplits || !transfers.length) continue;
        const rows = assignments.filter(row => row.cents > 0).sort((a,b) =>
          recipientOrder.get(a.employeeId)! - recipientOrder.get(b.employeeId)! ||
          indices.get(a.serverId)! - indices.get(b.serverId)!);
        if (!improved || splits < splitCount(best.transfers) ||
            (splits === splitCount(best.transfers) &&
             (transfers.length < best.transfers.length ||
              (transfers.length === best.transfers.length && rows.length < best.assignments.length)))) {
          best = { paid, assignments: rows, transfers };
          improved = true;
        }
        if (splitCount(best.transfers) === 0) return best;
      }
      if (attempts >= maxAttempts) break;
    }
    if (!improved) break;
  }
  return best;
}
