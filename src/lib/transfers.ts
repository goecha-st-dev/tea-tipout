/**
 * Chain net transfers so each receiving server has at most one incoming
 * transfer, while preserving every server's exact net balance.
 *
 * Positive balance: server must pay out that surplus.
 * Negative balance: server must receive that deficit.
 * A relay server can receive once and then pay once.
 */
export const chainTransfers = (balances: ReadonlyArray<{ id: string; balance: number }>): Transfer[] => {
  if (balances.some(item => !Number.isSafeInteger(item.balance))) return [];
  if (balances.reduce((sum, item) => sum + item.balance, 0) !== 0) return [];

  const donors = balances.filter(item => item.balance > 0)
    .sort((a, b) => b.balance - a.balance || a.id.localeCompare(b.id));
  const receivers = balances.filter(item => item.balance < 0)
    .sort((a, b) => a.balance - b.balance || a.id.localeCompare(b.id));

  // All surpluses first ensures the running balance never becomes negative.
  const chain = [...donors, ...receivers];
  const transfers: Transfer[] = [];
  let runningCents = 0;

  for (let index = 0; index < chain.length - 1; index++) {
    const current = chain[index]!;
    runningCents += current.balance;
    if (runningCents > 0) {
      transfers.push({
        fromId: current.id,
        toId: chain[index + 1]!.id,
        cents: runningCents,
      });
    }
  }

  return transfers;
};
