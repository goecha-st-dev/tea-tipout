/**
 * Minimize direct server transfers after support has been paid.
 * Positive balances pay; negative balances receive.
 * No relay servers, so no one both sends and receives settlement transfers.
 *
 * We search for the fewest instructions on small shifts. For large shifts
 * a deterministic direct-payment fallback avoids combinatorial work.
 * All amounts are safe integer cents.
 */
export const directTransfers = (
  balances: ReadonlyArray<{ id: string; balance: number }>,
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

  const greedy = (): Transfer[] => {
    const remaining = [...amounts];
    const missing = [...needs];
    const payments: Transfer[] = [];

    // Exact matches finish both participants in a single instruction.
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i] === 0) continue;
      const j = missing.findIndex(amount => amount === remaining[i]);
      if (j >= 0) {
        payments.push(transfer(i, j, remaining[i]!));
        missing[j] = 0;
        remaining[i] = 0;
      }
    }

    for (let i = 0; i < remaining.length; i++) {
      while (remaining[i]! > 0) {
        const j = missing.findIndex(amount => amount > 0);
        if (j < 0) return [];
        const value = Math.min(remaining[i]!, missing[j]!);
        payments.push(transfer(i, j, value));
        remaining[i]! -= value;
        missing[j]! -= value;
      }
    }
    return payments;
  };

  let best = greedy();
  // A small bounded search is sufficient for typical Tea shifts.
  // Every step exhausts a donor or receiver; thus there are no cycles.
  if (donors.length + receivers.length > 10 || best.length <= 1) return best;

  let attempts = 0;
  const maxAttempts = 25000;
  const walk = (paid: number[], owed: number[], instructions: Transfer[]) => {
    if (++attempts > maxAttempts || instructions.length >= best.length) return;
    const sourceCount = paid.filter(amount => amount > 0).length;
    const destCount = owed.filter(amount => amount > 0).length;
    if (!sourceCount && !destCount) {
      best = instructions;
      return;
    }
    if (!sourceCount || !destCount ||
        instructions.length + Math.max(sourceCount, destCount) >= best.length) return;

    // Check every possible direct payment, prioritizing exact matches.
    const candidates: Array<{ i: number; j: number; exact: boolean }> = [];
    for (let i = 0; i < paid.length; i++) {
      if (!paid[i]) continue;
      for (let j = 0; j < owed.length; j++) {
        if (owed[j]) candidates.push({ i, j, exact: paid[i] === owed[j] });
      }
    }
    candidates.sort((a, b) => Number(b.exact) - Number(a.exact));
    for (const { i, j } of candidates) {
      const amount = Math.min(paid[i]!, owed[j]!);
      const nextPaid = [...paid], nextOwed = [...owed];
      nextPaid[i]! -= amount;
      nextOwed[j]! -= amount;
      walk(nextPaid, nextOwed, [...instructions, transfer(i, j, amount)]);
      if (attempts > maxAttempts) return;
    }
  };
  walk(amounts, needs, []);
  return best;
};

// Backward-compatible export for older imports; behavior is now direct.
export const chainTransfers = directTransfers;
