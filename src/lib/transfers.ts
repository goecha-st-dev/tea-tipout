/**
 * Prefer one direct payer per receiving server, then minimize instructions.
 * Positive balances pay; negative balances receive. No relay servers.
 * A bounded search improves deterministic greedy plans on small shifts.
 * All amounts are integer cents.
 */
export const directTransfers = (
  balances: ReadonlyArray<{ id: string; balance: number }>,
  searchBudget = 25000,
): Transfer[] => {
  if (balances.some(item => !Number.isSafeInteger(item.balance))) return [];
  if (balances.reduce((sum, item) => sum + item.balance, 0) !== 0) return [];

  const donors = balances.filter(item => item.balance > 0)
    .sort((a, b) => b.balance - a.balance || a.id.localeCompare(b.id));
  const receivers = balances.filter(item => item.balance < 0)
    .map(item => ({ id: item.id, amount: -item.balance }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));

  if (!donors.length || !receivers.length) return [];
  const amounts = donors.map(d => d.balance);
  const needs = receivers.map(r => r.amount);
  const transfer = (i: number, j: number, cents: number): Transfer => ({
    fromId: donors[i]!.id, toId: receivers[j]!.id, cents,
  });
  const score = (payments: readonly Transfer[]) => {
    const counts = new Map<string, number>();
    for (const payment of payments) counts.set(payment.toId, (counts.get(payment.toId) ?? 0) + 1);
    return { splits: [...counts.values()].filter(count => count > 1).length, instructions: payments.length };
  };
  const better = (a: ReturnType<typeof score>, b: ReturnType<typeof score>) =>
    a.splits < b.splits || (a.splits === b.splits && a.instructions < b.instructions);

  const greedy = (wholeFirst: boolean): Transfer[] => {
    const remaining = [...amounts], missing = [...needs];
    const payments: Transfer[] = [];
    const pay = (i: number, j: number) => {
      const value = Math.min(remaining[i]!, missing[j]!);
      payments.push(transfer(i, j, value));
      remaining[i]! -= value;
      missing[j]! -= value;
    };
    // Exact matches complete both sides.
    for (let i = 0; i < remaining.length; i++) {
      const j = missing.findIndex(amount => amount === remaining[i] && amount > 0);
      if (j >= 0) pay(i,j);
    }
    if (wholeFirst) {
      // Reserve full payments before spending leftover balances on partial ones.
      // Largest needs first, choosing the smallest sufficient donor.
      for (let j = 0; j < missing.length; j++) {
        if (!missing[j]) continue;
        let bestDonor = -1;
        for (let i = 0; i < remaining.length; i++) {
          if (remaining[i]! >= missing[j]! &&
              (bestDonor < 0 || remaining[i]! < remaining[bestDonor]!)) bestDonor = i;
        }
        if (bestDonor >= 0) pay(bestDonor,j);
      }
    }
    // Preserve direct payments even when a receiver needs several donors.
    for (let i = 0; i < remaining.length; i++) {
      while (remaining[i]! > 0) {
        const j = missing.findIndex(amount => amount > 0);
        if (j < 0) return [];
        pay(i,j);
      }
    }
    return payments;
  };

  let best = greedy(true);
  let bestScore = score(best);
  const original = greedy(false);
  const originalScore = score(original);
  if (better(originalScore,bestScore)) { best = original; bestScore = originalScore; }
  const minimumInstructions = Math.max(donors.length,receivers.length);
  if (donors.length + receivers.length > 10 ||
      (bestScore.splits === 0 && bestScore.instructions === minimumInstructions)) return best;

  let attempts = 0;
  const maxAttempts = searchBudget;
  const walk = (paid: number[], owed: number[], counts: number[], splits: number, instructions: Transfer[]) => {
    if (++attempts > maxAttempts || splits > bestScore.splits) return;
    const sourceCount = paid.filter(amount => amount > 0).length;
    const destCount = owed.filter(amount => amount > 0).length;
    if (!sourceCount && !destCount) {
      const candidate = { splits, instructions: instructions.length };
      if (better(candidate,bestScore)) { best = instructions; bestScore = candidate; }
      return;
    }
    if (!sourceCount || !destCount ||
        (splits === bestScore.splits &&
         instructions.length + Math.max(sourceCount,destCount) >= bestScore.instructions)) return;

    // Prefer whole receiver payments; try exact matches first among them.
    const candidates: Array<{ i: number; j: number; priority: number }> = [];
    for (let i = 0; i < paid.length; i++) {
      if (!paid[i]) continue;
      for (let j = 0; j < owed.length; j++) {
        if (owed[j]) candidates.push({ i, j, priority: paid[i] === owed[j] ? 0 : paid[i]! >= owed[j]! ? 1 : 2 });
      }
    }
    candidates.sort((a,b) => a.priority - b.priority || a.j - b.j || a.i - b.i);
    for (const { i,j } of candidates) {
      const amount = Math.min(paid[i]!,owed[j]!);
      const nextPaid = [...paid], nextOwed = [...owed], nextCounts = [...counts];
      nextPaid[i]! -= amount;
      nextOwed[j]! -= amount;
      nextCounts[j]!++;
      walk(nextPaid,nextOwed,nextCounts,splits + (nextCounts[j] === 2 ? 1 : 0),[...instructions,transfer(i,j,amount)]);
      if (attempts > maxAttempts ||
          (bestScore.splits === 0 && bestScore.instructions === minimumInstructions)) return;
    }
  };
  walk(amounts,needs,needs.map(() => 0),0,[]);
  return best;
};

// Backward-compatible export for older imports; behavior is now direct.
export const chainTransfers = directTransfers;
