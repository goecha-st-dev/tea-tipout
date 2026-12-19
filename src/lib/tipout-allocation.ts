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
 * Strict settlement: only original surplus can fund an obligation. A receiving
 * server never pays support or another server. Search whole fits before splits,
 * using largest original card tips for deficits and best-fit for support.
 * No unsafe waterfall fallback is emitted if constraints cannot be reconciled.
 */
export function allocateServerFirst(
  servers: readonly Server[], targets: readonly number[], recipients: readonly CalculatedEmployee[],
  _fallback: Plan, _version?: 2, wholeSupport = false,
): Plan {
  const empty = (): Plan => ({ paid: servers.map(() => 0), assignments: [], transfers: [] });
  if (servers.length !== targets.length || !servers.length ||
      new Set(servers.map(s => s.id)).size !== servers.length ||
      new Set(recipients.map(r => r.id)).size !== recipients.length ||
      servers.some(s => !Number.isSafeInteger(s.tips) || s.tips < 0) ||
      targets.some(t => !Number.isSafeInteger(t) || t < 0) ||
      recipients.some(r => !Number.isSafeInteger(r.actualCents) || r.actualCents < 0)) return empty();
  const balances = servers.map((s,i) => s.tips - targets[i]!);
  const remaining = balances.map(n => Math.max(0,n));
  const deficits = balances.map((n,index) => ({index, amount:Math.max(0,-n)}))
    .filter(x => x.amount > 0).sort((a,b) => b.amount-a.amount || a.index-b.index);
  const support = recipients.map((r,index) => ({index, amount:r.actualCents}))
    .filter(x => x.amount > 0).sort((a,b) => b.amount-a.amount || a.index-b.index);
  if (wholeSupport && support.some(person => person.amount % 100 !== 0)) return empty();
  const required = [...deficits,...support].reduce((n,x) => n+x.amount,0);
  if (!Number.isSafeInteger(required) || remaining.reduce((a,b)=>a+b,0)!==required) return empty();
  if (servers.length>50 || recipients.length>101) return empty();

  const plan = empty();
  let attempts = 0;
  const budget = 30000;
  const totalBudget = 180000;
  let totalAttempts = 0;
  type Portion = { index:number; amount:number };
  const sources = () => remaining.map((amount,index)=>({amount,index})).filter(x=>x.amount>0);
  // Each split consumes one source's entire available surplus. Try both
  // directions and every feasible partner, preferring a whole-fit partner
  // with the least unused capacity. Never open a third source.
  const choices = (need:number, server:boolean, allowSplit:boolean): Portion[][] => {
    const donors = sources().sort((a,b)=>server
      ? servers[b.index]!.tips-servers[a.index]!.tips || b.amount-a.amount || a.index-b.index
      : a.amount-b.amount || a.index-b.index);
    const result: Portion[][] = [];
    const seen = new Set<number>();
    for (const donor of donors) {
      if (donor.amount<need || (!server && seen.has(donor.amount))) continue;
      seen.add(donor.amount);
      result.push([{index:donor.index,amount:need}]);
    }
    if (!allowSplit) return result;
    for (const first of [...donors].sort((a,b)=>b.amount-a.amount || a.index-b.index)) {
      if (first.amount>=need) continue;
      const rest=need-first.amount;
      for (const second of donors.filter(d=>d.index!==first.index && d.amount>=rest)
        .sort((a,b)=>a.amount-b.amount || a.index-b.index)) {
        result.push([first,{index:second.index,amount:rest}]);
      }
    }
    if (wholeSupport && server) {
      // For a split incoming server transfer, consider boundary portions
      // that leave both donors with whole-dollar capacity for support.
      for (const first of donors) {
        for (const second of donors) {
          if (second.index <= first.index) continue;
          const low = Math.max(1, need - second.amount);
          const high = Math.min(first.amount, need - 1);
          if (low > high || (first.amount + second.amount - need) % 100 !== 0) continue;
          const residue = first.amount % 100;
          const smallest = low + (residue - low % 100 + 100) % 100;
          const largest = high - (high % 100 - residue + 100) % 100;
          for (const amount of new Set([smallest, largest])) {
            if (amount < low || amount > high) continue;
            result.push([{index:first.index,amount},{index:second.index,amount:need-amount}]);
          }
        }
      }
    }
    return result;
  };
  const visit = (index:number, serverSplits:number, supportSplits:number): boolean => {
    if (++attempts>budget || ++totalAttempts>totalBudget) return false;
    // After server deficits are funded, all remaining surplus must be payable in dollars.
    if (wholeSupport && index === deficits.length && remaining.some(n => n % 100 !== 0)) return false;
    if (index===deficits.length+support.length) return remaining.every(n=>n===0);
    const isServer=index<deficits.length;
    const obligation=(isServer?deficits[index]:support[index-deficits.length])!;
    const allowed=isServer?serverSplits:supportSplits;
    for (const portions of choices(obligation.amount,isServer,allowed>0)) {
      const split=portions.length-1;
      for (const p of portions) {
        remaining[p.index]!-=p.amount;
        const donor=servers[p.index]!;
        if (isServer) plan.transfers.push({fromId:donor.id,toId:servers[obligation.index]!.id,cents:p.amount});
        else {
          const person=recipients[obligation.index]!;
          plan.paid[p.index]!+=p.amount;
          plan.assignments.push({employeeId:person.id,employeeName:person.name,role:person.role,serverId:donor.id,serverName:donor.name,cents:p.amount});
        }
      }
      if (visit(index+1,serverSplits-(isServer?split:0),supportSplits-(isServer?0:split))) return true;
      for (const p of portions) {
        remaining[p.index]!+=p.amount;
        if (isServer) plan.transfers.pop();
        else { plan.assignments.pop(); plan.paid[p.index]!-=p.amount; }
      }
      if (attempts>budget || totalAttempts>totalBudget) break;
    }
    return false;
  };
  // Preserve a valid bounded-search fallback before pursuing minimal splits.
  let feasible: Plan | undefined;
  if (visit(0, deficits.length, support.length)) {
    feasible = {paid:[...plan.paid], assignments:[...plan.assignments], transfers:[...plan.transfers]};
    plan.paid.fill(0); plan.assignments.length = 0; plan.transfers.length = 0;
    balances.forEach((balance, index) => { remaining[index] = Math.max(0, balance); });
  }
  const ordered = (candidate: Plan): Plan => {
    const recipientOrder=new Map(recipients.map((r,i)=>[r.id,i]));
    const serverOrder=new Map(servers.map((s,i)=>[s.id,i]));
    candidate.assignments.sort((a,b)=>recipientOrder.get(a.employeeId)!-recipientOrder.get(b.employeeId)! || serverOrder.get(a.serverId)!-serverOrder.get(b.serverId)!);
    return candidate;
  };
  // Alternative zero-split search: fill entire donor sheets by exact subsets.
  // The obligation-first traversal may exhaust its budget even for an all-whole
  // solution. Trying exact single/pair fits first avoids many redundant states.
  const exactWholePartition = (): Plan | undefined => {
    const obligations: Obligation[] = [
      ...deficits.map(x => ({...x,kind:'server' as const})),
      ...support.map(x => ({...x,kind:'support' as const})),
    ];
    const donors = balances.map((amount,index)=>({amount,index})).filter(x=>x.amount>0)
      .sort((a,b)=>a.amount-b.amount || a.index-b.index);
    const candidate = empty();
    let work=0;
    const maxWork=100000;
    const picks: {donor:number; items: Obligation[]}[]=[];
    const fill = (i:number, pending:Obligation[]):boolean => {
      if (++work>maxWork) return false;
      if (i===donors.length) return !pending.length;
      const donor=donors[i]!;
      const use = (indices:number[]):boolean => {
        const used=new Set(indices);
        picks.push({donor:donor.index,items:indices.map(j=>pending[j]!)});
        if (fill(i+1,pending.filter((_,j)=>!used.has(j)))) return true;
        picks.pop();
        return false;
      };
      if (i===donors.length-1) return pending.reduce((n,p)=>n+p.amount,0)===donor.amount && use(pending.map((_,j)=>j));
      if (pending.some(p=>p.amount>donors[donors.length-1]!.amount)) return false;
      for(let j=0;j<pending.length && work<maxWork;j++){
        if(pending[j]!.amount===donor.amount && use([j])) return true;
        for(let k=j+1;k<pending.length && work<maxWork;k++){
          if(pending[j]!.amount+pending[k]!.amount===donor.amount && use([j,k])) return true;
        }
      }
      const subset=(start:number,need:number,indices:number[]):boolean=>{
        if(++work>maxWork) return false;
        if(!need) return indices.length>=3 && use(indices);
        const seen=new Set<number>();
        for(let j=start;j<pending.length && work<maxWork;j++){
          const amount=pending[j]!.amount;
          if(amount>need || seen.has(amount)) continue;
          seen.add(amount);
          if(subset(j+1,need-amount,[...indices,j])) return true;
        }
        return false;
      };
      return subset(0,donor.amount,[]);
    };
    if(!fill(0,obligations)) return undefined;
    for(const {donor,items} of picks){
      const source=servers[donor]!;
      for(const item of items){
        if(item.kind==='server') candidate.transfers.push({fromId:source.id,toId:servers[item.index]!.id,cents:item.amount});
        else {
          const person=recipients[item.index]!;
          candidate.paid[donor]!+=item.amount;
          candidate.assignments.push({employeeId:person.id,employeeName:person.name,role:person.role,serverId:source.id,serverName:source.name,cents:item.amount});
        }
      }
    }
    return ordered(candidate);
  };
  // Lexicographic objective: minimize split server receipts, then split
  // support payouts. A deterministic bound keeps the mobile UI responsive.
  for (let serverSplits=0;serverSplits<=deficits.length;serverSplits++) {
    for (let supportSplits=0;supportSplits<=Math.min(support.length,servers.length);supportSplits++) {
      attempts=0;
      if (visit(0,serverSplits,supportSplits)) {
        const recipientOrder=new Map(recipients.map((r,i)=>[r.id,i]));
        const serverOrder=new Map(servers.map((s,i)=>[s.id,i]));
        plan.assignments.sort((a,b)=>recipientOrder.get(a.employeeId)!-recipientOrder.get(b.employeeId)! || serverOrder.get(a.serverId)!-serverOrder.get(b.serverId)!);
        return plan;
      }
      if (totalAttempts>totalBudget) return feasible ? ordered(feasible) : empty();
      if (attempts>budget) {
        if (serverSplits===0 && supportSplits===0) {
          const whole=exactWholePartition();
          if (whole) return whole;
        }
        if (feasible) return ordered(feasible);
        // An exhausted strict search is not proof of impossibility.
        // The initial relaxed search was bounded too; continue with the next budget.
      }
    }
  }
  return feasible ? ordered(feasible) : empty();
}
