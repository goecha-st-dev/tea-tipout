import { allocate, cents, equalSupportShares, numberOf } from './money.ts';
import { percentageTipoutCents, supportRateBasisPoints } from './support-rates.ts';

/** Calculate an individual payment or one shared pool before allocation. */
export function miscTipoutCents(item: MiscTipout, netSalesCents: number): number {
  const label = item.name.trim() || 'Misc tipout';
  if (item.mode === 'percentage') {
    if (!item.percentage.trim()) throw new Error(`${label}: enter tipout percentage (0 if none).`);
    return percentageTipoutCents(netSalesCents, supportRateBasisPoints(item.percentage, label));
  }
  if (item.mode === 'quantity') {
    if (!item.quantity.trim() || !item.unitAmount.trim()) throw new Error(`${label}: enter quantity and amount per item.`);
    const total = numberOf(item.quantity, label) * cents(item.unitAmount, label);
    if (!Number.isSafeInteger(total) || total > 100_000_000) throw new Error(`${label}: payout is too large.`);
    return total;
  }
  if (!item.amount.trim()) throw new Error(`${label}: enter payout amount (0 if none).`);
  return cents(item.amount, label);
}

const labelKey = (value?: string): string => (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
export function matchingMisc(a: MiscTipout, b: MiscTipout): boolean {
  if (a.id === b.id) return false;
  return !!(labelKey(a.roleLabel) && labelKey(a.roleLabel) === labelKey(b.roleLabel) ||
    labelKey(a.description) && labelKey(a.description) === labelKey(b.description));
}
export function miscSuggestions(items: readonly MiscTipout[], item: MiscTipout, field: 'roleLabel' | 'description'): string[] {
  const seen = new Set<string>();
  return items.filter(other => other.id !== item.id).flatMap(other => {
    const value = other[field]?.trim() ?? '';
    const key = labelKey(value);
    if (!key || key === labelKey(item[field]) || seen.has(key)) return [];
    if (labelKey(item[field]) && !key.includes(labelKey(item[field]))) return [];
    seen.add(key);
    return [value];
  }).slice(0, 5);
}
const formula = (item: MiscTipout) => ({
  mode: item.mode, percentage: item.percentage, amount: item.amount,
  quantity: item.quantity, unitAmount: item.unitAmount,
});
type Formula = ReturnType<typeof formula>;

/** A group ID is independent of the recipient's continuing presence.
 * Each member stores an identical formula; reject inconsistent imported groups.
 * Group membership never changes merely because a label is edited. */
export function editMiscTipout(items: readonly MiscTipout[], id: string, changes: Partial<MiscTipout>): MiscTipout[] {
  const selected = items.find(item => item.id === id);
  if (!selected) return [...items];
  const updated = { ...selected, ...changes };
  const shared = formula(updated);
  return items.map(item => item.id === id ? updated :
    selected.splitGroupId && item.splitGroupId === selected.splitGroupId ? { ...item, ...shared } : item);
}

export function joinMiscSplit(items: readonly MiscTipout[], id: string, targetId: string, newGroupId: string): MiscTipout[] {
  const selected = items.find(item => item.id === id);
  const target = items.find(item => item.id === targetId);
  if (!selected || !target || selected.splitGroupId || !matchingMisc(selected, target) ||
      !newGroupId || items.some(item => item.splitGroupId === newGroupId)) return [...items];
  const groupId = target.splitGroupId ?? newGroupId;
  return items.map(item => item.id === id || item.id === targetId
    ? { ...item, ...formula(target), splitGroupId: groupId } : item);
}

/** Leaving a shared pool never silently creates a second payment. */
export function leaveMiscSplit(items: readonly MiscTipout[], id: string): MiscTipout[] {
  const selected = items.find(item => item.id === id);
  if (!selected?.splitGroupId) return [...items];
  const group = items.filter(item => item.splitGroupId === selected.splitGroupId);
  return items.map(item => {
    if (item.id === id) return { ...item, splitGroupId: undefined, amount: '', percentage: '', quantity: '', unitAmount: '' };
    if (group.length === 2 && item.splitGroupId === selected.splitGroupId) return { ...item, splitGroupId: undefined };
    return item;
  });
}

export function removeMiscTipout(items: readonly MiscTipout[], id: string): MiscTipout[] {
  const removed = items.find(item => item.id === id);
  const remaining = items.filter(item => item.id !== id);
  const group = remaining.filter(item => removed?.splitGroupId && item.splitGroupId === removed.splitGroupId);
  return group.length === 1 ? remaining.map(item => item.id === group[0]!.id ? { ...item, splitGroupId: undefined } : item) : remaining;
}

export interface MiscShare { cents: number; poolCents: number; count: number; error?: string }

export function miscShares(items: readonly MiscTipout[], netSalesCents: number, strictEqual = false): Map<string, MiscShare> {
  const groups = new Map<string, MiscTipout[]>();
  const shares = new Map<string, MiscShare>();
  for (const item of items) {
    const key = item.splitGroupId ? 'group:' + item.splitGroupId : 'single:' + item.id;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    try {
      const first = group[0]!;
      if (group.some(item => JSON.stringify(formula(item)) !== JSON.stringify(formula(first)))) {
        throw new Error('Miscellaneous split has inconsistent calculation settings. Review the shared payout.');
      }
      const poolCents = miscTipoutCents(first, netSalesCents);
      const amounts = strictEqual ? equalSupportShares(poolCents, group.map(() => true)) : allocate(poolCents, group.map(() => 1));
      group.forEach((item, i) => shares.set(item.id, { cents: amounts[i]!, poolCents, count: group.length }));
    } catch (error) {
      group.forEach(item => shares.set(item.id, { cents: 0, poolCents: 0, count: group.length, error: (error as Error).message }));
    }
  }
  return shares;
}

/** Fail closed for inconsistent shared formulas in imported records. */
export function validMiscGroups(items: readonly MiscTipout[]): boolean {
  const groups = new Map<string, Formula>();
  for (const item of items) {
    if (!item.splitGroupId) continue;
    const current = formula(item);
    const existing = groups.get(item.splitGroupId);
    if (existing && JSON.stringify(existing) !== JSON.stringify(current)) return false;
    groups.set(item.splitGroupId, current);
  }
  return true;
}
