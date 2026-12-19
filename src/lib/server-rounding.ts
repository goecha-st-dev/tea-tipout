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

/** Bounded alternate equal-mode cent assignments, in stable seed preference.
 * Prune impossible no-deficit candidates by donor residue; never increase
 * the one-cent tolerance. The caller stops on the first reconciled plan. */
export function* alternateEqualTargets(total: number, tips: readonly number[], preferred: readonly number[]): Generator<number[]> {
  if (!tips.length) return;
  const low = Math.floor(total / tips.length);
  const remainder = total % tips.length;
  if (!remainder) return;
  const noDeficit = tips.every(amount => amount >= low + 1);
  const order = tips.map((_, index) => index).sort((a, b) => preferred[b]! - preferred[a]! || a - b);
  const candidate = tips.map(() => low);
  let emitted = 0;
  let visited = 0;
  function* visit(position: number, left: number): Generator<number[]> {
    if (++visited > 2048 || emitted >= 12 || left < 0 || left > tips.length - position) return;
    if (position === order.length) {
      if (left === 0 && candidate.some((amount, i) => amount !== preferred[i])) {
        emitted++;
        yield [...candidate];
      }
      return;
    }
    const index = order[position]!;
    for (const extra of [1, 0]) {
      if (extra > left || (noDeficit && (tips[index]! - low - extra) % 100 !== 0)) continue;
      candidate[index] = low + extra;
      yield* visit(position + 1, left - extra);
    }
  }
  yield* visit(0, remainder);
}
