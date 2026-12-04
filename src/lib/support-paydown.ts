import { directTransfers } from './transfers.ts';

/**
 * Ordered support waterfall:
 * - Start at the first server in report order.
 * - Pay support recipients in their configured order.
 * - Carry a partially funded payout forward to the next available server.
 * - Never assign more than two payers to a recipient; any shortfall on
 *   the second payer is reconciled through subsequent server transfers.
 *
 * No payments are executed here. All values are integer cents.
 */
export function allocateOrderedSupportPaydown(
  servers: ReadonlyArray<{ id: string; name: string; tips: number }>,
  targets: readonly number[],
  recipients: ReadonlyArray<CalculatedEmployee>,
): { paid: number[]; assignments: SupportAssignment[] } {
  if (servers.length !== targets.length) throw new Error('Server targets must match reports.');
  if (servers.some(server => !Number.isSafeInteger(server.tips) || server.tips < 0) ||
      targets.some(target => !Number.isSafeInteger(target) || target < 0) ||
      recipients.some(person => !Number.isSafeInteger(person.actualCents) || person.actualCents < 0)) {
    throw new Error('Invalid support allocation amounts.');
  }

  const paid = servers.map(() => 0);
  const assignments: SupportAssignment[] = [];
  const capacity = (i: number): number => servers[i]!.tips - targets[i]! - paid[i]!;
  const assign = (i: number, employee: CalculatedEmployee, amount: number) => {
    if (amount <= 0) return;
    paid[i]! += amount;
    assignments.push({
      employeeId: employee.id,
      employeeName: employee.name,
      role: employee.role,
      serverId: servers[i]!.id,
      serverName: servers[i]!.name,
      cents: amount,
    });
  };

  let index = 0;
  const nextAvailable = (from: number): number => {
    for (let i = from; i < servers.length; i++) {
      if (capacity(i) > 0) return i;
    }
    return -1;
  };

  for (const employee of recipients) {
    const amount = employee.actualCents;
    if (amount === 0) continue;
    if (!servers.length) break;

    const first = nextAvailable(index);
    if (first < 0) {
      // Overrides or pathological inputs may require borrowing via a
      // server-to-server transfer. Keep the instruction with the final server.
      assign(servers.length - 1, employee, amount);
      continue;
    }
    index = first;

    if (capacity(first) >= amount) {
      assign(first, employee, amount);
      continue;
    }

    const firstAmount = capacity(first);
    const second = nextAvailable(first + 1);
    if (second < 0) {
      // Keep one instruction when no later server has surplus.
      // A direct incoming transfer covers any resulting shortfall.
      assign(first, employee, amount);
      continue;
    }

    assign(first, employee, firstAmount);
    assign(second, employee, amount - firstAmount);
    index = second;
  }

  return { paid, assignments };
}

type Paydown = { paid: number[]; assignments: SupportAssignment[] };

/** Only adjust the ordered waterfall if the change actually eliminates a
 * split server receipt. Move a support payment to a server with leftover
 * surplus, freeing the other server to cover a receiver in one payment.
 * Never create a new deficit or allow a third support payer. */
function absorbResidualSurpluses(
  servers: ReadonlyArray<{ id: string; name: string; tips: number }>,
  targets: readonly number[],
  recipients: ReadonlyArray<CalculatedEmployee>,
  baseline: Paydown,
): Paydown {
  const indices = new Map(servers.map((server,index) => [server.id,index]));
  const recipientOrder = new Map(recipients.map((person,index) => [person.id,index]));
  const balancesFor = (plan: Paydown) => servers.map((server,index) => ({
    id:server.id, balance:server.tips-targets[index]!-plan.paid[index]!,
  }));
  const splitCount = (ids: string[]): number => {
    const counts = new Map<string,number>();
    for (const id of ids) counts.set(id,(counts.get(id) ?? 0)+1);
    return [...counts.values()].filter(count => count > 1).length;
  };
  const measure = (plan: Paydown, transfers: Transfer[]) => ({
    serverSplits:splitCount(transfers.map(item => item.toId)),
    supportSplits:splitCount(plan.assignments.map(item => item.employeeId)),
    instructions:transfers.length+plan.assignments.length,
  });
  const preferable = (a: ReturnType<typeof measure>, b: ReturnType<typeof measure>) =>
    a.serverSplits < b.serverSplits ||
    (a.serverSplits === b.serverSplits && (a.supportSplits < b.supportSplits ||
      (a.supportSplits === b.supportSplits && a.instructions < b.instructions)));
  let current = baseline;
  let transfers = directTransfers(balancesFor(current));
  let currentScore = measure(current,transfers);
  // Most shifts have no split server receipts. Avoid extra searches in that case.
  if (!currentScore.serverSplits) return baseline;
  let evaluations = 0;
  const limit = 96;
  for (let pass = 0; pass < 3 && evaluations < limit && currentScore.serverSplits; pass++) {
    const balances = balancesFor(current);
    let best = current;
    let bestTransfers = transfers;
    let bestScore = currentScore;
    const receivers = [...new Set(transfers.map(item => item.toId))];
    for (const receiver of receivers) {
      const incoming = transfers.filter(item => item.toId === receiver);
      if (incoming.length < 2) continue;
      for (const keep of incoming) {
        const from = indices.get(keep.fromId)!;
        for (const absorb of incoming) {
          if (absorb.fromId === keep.fromId) continue;
          const to = indices.get(absorb.fromId)!;
          const capacity = balances[to]!.balance;
          if (capacity <= 0) continue;
          // Work from the most recently assigned support payout backward.
          // Full moves are considered first, partial moves only if they help.
          for (const row of [...current.assignments].reverse()) {
            if (row.serverId !== keep.fromId) continue;
            const existing = current.assignments.find(item => item.employeeId === row.employeeId && item.serverId === absorb.fromId);
            const payerCount = current.assignments.filter(item => item.employeeId === row.employeeId).length;
            const amounts = [...new Set([row.cents, Math.min(row.cents,capacity), absorb.cents])];
            for (const amount of amounts) {
              if (evaluations >= limit) break;
              if (amount <= 0 || amount > row.cents || amount > capacity) continue;
              if (amount < row.cents && !existing && payerCount >= 2) continue;
              const assignments = current.assignments.flatMap(item => {
                if (item === row) return amount === row.cents ? [] : [{...item,cents:item.cents-amount}];
                if (item === existing) return [{...item,cents:item.cents+amount}];
                return [item];
              });
              if (!existing) assignments.push({...row,serverId:servers[to]!.id,serverName:servers[to]!.name,cents:amount});
              assignments.sort((a,b) => recipientOrder.get(a.employeeId)!-recipientOrder.get(b.employeeId)! ||
                indices.get(a.serverId)!-indices.get(b.serverId)!);
              const paid = [...current.paid];
              paid[from]! -= amount;
              paid[to]! += amount;
              const candidate = {paid,assignments};
              evaluations++;
              const candidateTransfers = directTransfers(balancesFor(candidate),500);
              const candidateScore = measure(candidate,candidateTransfers);
              if (candidateScore.serverSplits < currentScore.serverSplits && preferable(candidateScore,bestScore)) {
                best = candidate;
                bestTransfers = candidateTransfers;
                bestScore = candidateScore;
              }
            }
          }
        }
      }
    }
    if (best === current) break;
    current = best;
    transfers = bestTransfers;
    currentScore = bestScore;
  }
  return current;
}

/** Ordered waterfall plus first-pass residual optimization. */
export function allocateSupportPaydown(servers: ReadonlyArray<{id:string;name:string;tips:number}>,targets:readonly number[],recipients:ReadonlyArray<CalculatedEmployee>): Paydown {
  return absorbResidualSurpluses(servers,targets,recipients,allocateOrderedSupportPaydown(servers,targets,recipients));
}
