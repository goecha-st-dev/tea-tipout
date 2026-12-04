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

/** Maximum distinct incoming server payers, not the number of split recipients. */
export function exceedsServerPayerLimit(plan: Plan): boolean {
  const payers = new Map<string, Set<string>>();
  for (const transfer of plan.transfers) {
    if (transfer.cents <= 0) continue;
    const sources = payers.get(transfer.toId) ?? new Set<string>();
    sources.add(transfer.fromId);
    payers.set(transfer.toId, sources);
    if (sources.size > 2) return true;
  }
  return false;
}

/**
 * Reserve server shortfalls before assigning support. Largest remaining surplus
 * pays first; fill that donor's residual with the largest whole payout that fits.
 * Search alternatives if the preferred choice would require a third payer.
 * The search is deterministic and bounded; no relay transfers or lost cents.
 */
export function allocateServerFirst(
  servers: readonly Server[], targets: readonly number[], recipients: readonly CalculatedEmployee[],
  fallback: Plan, version?: 2,
): Plan {
  if (servers.length !== targets.length || !servers.length ||
      new Set(servers.map(s => s.id)).size !== servers.length ||
      new Set(recipients.map(r => r.id)).size !== recipients.length ||
      servers.some(s => !Number.isSafeInteger(s.tips) || s.tips < 0) ||
      targets.some(t => !Number.isSafeInteger(t) || t < 0) ||
      recipients.some(r => !Number.isSafeInteger(r.actualCents) || r.actualCents < 0)) return fallback;
  const balances = servers.map((s,i) => s.tips - targets[i]!);
  const remaining = balances.map(n => Math.max(0,n));
  const deficits = balances.map((n,i) => ({ index:i, amount:Math.max(0,-n) }))
    .filter(x => x.amount > 0).sort((a,b) => b.amount-a.amount || a.index-b.index);
  const support = recipients.map(r => r.actualCents);
  const required = deficits.reduce((n,r) => n+r.amount,0) + support.reduce((a,b) => a+b,0);
  if (!Number.isSafeInteger(required) || remaining.reduce((a,b)=>a+b,0) !== required) return fallback;
  if (!deficits.length && version === 2) return optimizeTipoutSheets(servers, targets, recipients, fallback);

  const transfers: Transfer[] = [];
  const assignments: SupportAssignment[] = [];
  const paid = servers.map(() => 0);
  const supportPayers = recipients.map(() => 0);
  const donorOrder = () => remaining.map((amount,index)=>({amount,index})).filter(x=>x.amount>0)
    .sort((a,b)=>b.amount-a.amount || servers[b.index]!.tips-servers[a.index]!.tips || a.index-b.index);
  let attempts = 0;
  const budget = 24000;
  let supportAttempts = 0;
  const visitSupport = (): boolean => {
    if (++attempts > budget || ++supportAttempts > 1500) return false;
    // Spend the first source's remaining balance before opening another sheet.
    const donor = donorOrder().sort((a,b)=>balances[b.index]!-balances[a.index]! || a.index-b.index)[0];
    if (!donor) return support.every(n=>n===0);
    // Largest qualifying whole payment first, otherwise use the donor's
    // entire remaining balance on the largest outstanding eligible payout.
    const choices = support.map((amount,index)=>({amount,index}))
      .filter(x=>x.amount>0 && supportPayers[x.index]!<2 &&
        (supportPayers[x.index]===0 || x.amount<=donor.amount))
      .sort((a,b)=>Number(b.amount<=donor.amount)-Number(a.amount<=donor.amount) || b.amount-a.amount || a.index-b.index);
    for (const choice of choices) {
      const n = Math.min(donor.amount,choice.amount), i=donor.index, j=choice.index;
      const person=recipients[j]!, server=servers[i]!;
      remaining[i]!-=n; support[j]!-=n; paid[i]!+=n; supportPayers[j]!++;
      assignments.push({employeeId:person.id,employeeName:person.name,role:person.role,serverId:server.id,serverName:server.name,cents:n});
      if (visitSupport()) return true;
      assignments.pop(); remaining[i]!+=n; support[j]!+=n; paid[i]!-=n; supportPayers[j]!--;
      if (attempts>budget || supportAttempts>1500) break;
    }
    return false;
  };
  // When no direct support packing exists, a remaining surplus may fund a
  // support-paying server. That receiver never forwards server transfers.
  // This retains the two-payer cap for support and receiving servers.
  const fundSupport = (depth:number): boolean => {
    if (++attempts>budget) return false;
    supportAttempts=0;
    if (visitSupport()) return true;
    if (!depth || attempts>budget) return false;
    const senders=donorOrder().filter(d=>!transfers.some(t=>t.toId===servers[d.index]!.id))
      .sort((a,b)=>a.amount-b.amount || a.index-b.index);
    const receivers=remaining.map((amount,index)=>({amount,index})).filter(d=>{
      const id=servers[d.index]!.id;
      return !transfers.some(t=>t.fromId===id) &&
        new Set(transfers.filter(t=>t.toId===id).map(t=>t.fromId)).size<2;
    }).sort((a,b)=>b.amount-a.amount || a.index-b.index);
    for(const sender of senders) for(const receiver of receivers) {
      if(sender.index===receiver.index) continue;
      const i=sender.index,j=receiver.index,n=sender.amount;
      // Don't add a duplicate payment instruction for an existing pair.
      if(transfers.some(t=>t.fromId===servers[i]!.id && t.toId===servers[j]!.id)) continue;
      remaining[i]!-=n; remaining[j]!+=n;
      transfers.push({fromId:servers[i]!.id,toId:servers[j]!.id,cents:n});
      if(fundSupport(depth-1)) return true;
      transfers.pop(); remaining[i]!+=n; remaining[j]!-=n;
      if(attempts>budget) return false;
    }
    return false;
  };
  const visitServers = (index:number, need:number, count:number, maxPayers:number): boolean => {
    if (++attempts>budget) return false;
    if (index===deficits.length) return fundSupport(servers.length<=12 && support.some(n=>n>0) ? 2 : 0);
    const receiver=deficits[index]!;
    for (const donor of donorOrder()) {
      if (count+1===maxPayers && donor.amount<need) continue;
      const n=Math.min(donor.amount,need), i=donor.index;
      remaining[i]!-=n;
      transfers.push({fromId:servers[i]!.id,toId:servers[receiver.index]!.id,cents:n});
      const ok=n===need
        ? visitServers(index+1,deficits[index+1]?.amount ?? 0,0,maxPayers)
        : visitServers(index,need-n,count+1,maxPayers);
      if(ok) return true;
      transfers.pop(); remaining[i]!+=n;
      if(attempts>budget) break;
    }
    return false;
  };
  // First try all single-payer receipts; only then permit two.
  // Larger shifts get a bounded fallback rather than an unbounded search.
  if (servers.length<=50 && recipients.length<=100) {
    for (const maxPayers of [1,2]) {
      attempts=0;
      if (visitServers(0,deficits[0]?.amount ?? 0,0,maxPayers)) {
        const recipientOrder=new Map(recipients.map((r,i)=>[r.id,i]));
        const serverOrder=new Map(servers.map((s,i)=>[s.id,i]));
        assignments.sort((a,b)=>recipientOrder.get(a.employeeId)!-recipientOrder.get(b.employeeId)! || serverOrder.get(a.serverId)!-serverOrder.get(b.serverId)!);
        return {paid,assignments,transfers};
      }
    }
  }
  // Some support distributions require a receiving server to fund a support
  // payout. Retain a reconciled fallback only if it respects the server cap.
  const previous=preferSinglePayerPlan(servers,targets,recipients,fallback,version);
  if (!exceedsServerPayerLimit(previous)) return previous;
  return !exceedsServerPayerLimit(fallback) ? fallback : previous;
}
