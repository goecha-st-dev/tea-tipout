import { allocate } from './money.ts';

/** Stable pseudo-random tie order for a service. The seed is generated once
 * when the service is created and travels with its state and backups.
 * Reordering the roster cannot reroll an otherwise identical allocation.
 * The seed is not a secret or a security primitive.
 */
const rank = (seed: string, id: string): number => {
  let hash = 2166136261;
  for (const char of seed + ':' + id) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
};

export function allocateServerTargets(
  total: number, weights: number[], ids: readonly string[], seed?: string,
): number[] {
  if (!seed) return allocate(total, weights);
  const order = ids.map((id, index) => ({ id, index, rank: rank(seed, id) }))
    .sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.index - b.index);
  const shares = allocate(total, order.map(row => weights[row.index]!));
  const result = weights.map(() => 0);
  order.forEach((row, i) => { result[row.index] = shares[i]!; });
  return result;
}
