import { cents, numberOf } from './money.ts';
import { percentageTipoutCents, supportRateBasisPoints } from './support-rates.ts';

/** Misc payments are per recipient, not a shared role pool. */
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
