import { useExactSupportRounding } from './defaults.ts';

/** One service-level policy. Exact mode retains the historical cent rules.
 * Version 8 deliberately prevents older builds from silently recalculating a
 * whole-dollar service as exact cents. Never migrate finalized history. */
export const supportCashMode = (state: ServiceState): SupportCashMode =>
  state.supportCashMode === 'whole' ? 'whole' : 'exact';

export function withSupportCashMode(state: ServiceState, mode: SupportCashMode): ServiceState {
  if (mode === supportCashMode(state)) return state;
  if (mode === 'whole') return { ...useExactSupportRounding(state), version: 8, supportCashMode: 'whole' };
  const { supportCashMode: _mode, ...rest } = state;
  return { ...rest, version: state.settlementOnlyServers?.length ? 7 : 6 };
}

/** Round a nonnegative integer-cent entitlement once, never round POS tips. */
export function wholeDollarCents(cents: number): number {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Invalid support payout.');
  return Math.ceil(cents / 100) * 100;
}

/** Explicit equal groups may have a fractional cent before the existing
 * cent-level flooring. Round the mathematical equal share, not that floor. */
export function wholeEqualShare(poolCents: number, count: number): number {
  return count ? Math.ceil(poolCents / (count * 100)) * 100 : 0;
}

export const supportCashAdjustment = (result: Settlement): number =>
  result.employees.reduce((sum, person) => sum + (person.cashRoundingCents ?? 0), 0);
