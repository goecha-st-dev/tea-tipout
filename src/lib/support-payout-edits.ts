import { allocate, cents, inputDollars } from './money.ts';
import { effectiveSupportRate } from './analytics.ts';
import { activeSupportRate, formattedRate } from './support-rates.ts';
import { runnerEligibility } from './runner-pools.ts';

export type SupportPayoutMode = 'fixed-pool' | 'change-total';

const eligible = (person: SupportEmployee) => person.role !== 'runner' ||
  runnerEligibility(person, 'tea') || runnerEligibility(person, 'food');

const sum = (amounts: readonly number[]) => amounts.reduce((total, value) => total + value, 0);

/** Preserve the reserved cents separately from employee payouts. Old services retain their original policy. */
export function roleRoundingReserve(state: ServiceState, role: Role, calculatedPool: number, people: readonly Pick<CalculatedEmployee, 'suggestedCents'>[]): number {
  if (state.supportRoundingVersion !== 1 || !people.length) return 0;
  const staff = state.support.filter(person => person.role === role);
  return staff.some(person => person.override.trim())
    ? state.supportManualRemainderCents?.[role] ?? 0
    : Math.max(0, calculatedPool - sum(people.map(person => person.suggestedCents)));
}

export function rolePayoutPool(state: ServiceState, result: Settlement, role: Role) {
  const calculatedPool = { busser: result.totals.busserPoolCents, host: result.totals.hostPoolCents,
    bartender: result.totals.bartenderPoolCents, runner: result.totals.runnerPoolCents }[role];
  const people = result.employees.filter(person => person.role === role);
  const payoutCents = sum(people.map(person => person.actualCents));
  const reserveCents = roleRoundingReserve(state, role, calculatedPool, people);
  return { payoutCents, reserveCents, poolCents: payoutCents + reserveCents };
}

/** A live payout rate is derived from exact dollars, not written back as a rounded
 * formula rate (which would change untouched recipients). A fixed pool retains its
 * existing percentage, including when formula rounding creates a tiny difference. */
export function currentSupportRate(state: ServiceState, result: Settlement, role: Role): string {
  const t = result.totals;
  const calculated = { busser: t.busserPoolCents, host: t.hostPoolCents, bartender: t.bartenderPoolCents, runner: t.runnerPoolCents }[role];
  const base = { busser: t.salesCents, host: t.salesCents, bartender: t.eligibleLiquorCents, runner: t.foodCents }[role];
  const rounding = result.employees.filter(person => person.role === role).reduce((sum, person) => sum + (person.cashRoundingCents ?? 0), 0);
  const pool = rolePayoutPool(state, result, role).poolCents - rounding;
  if (pool === calculated || !state.support.some(person => person.role === role && person.override.trim())) {
    return formattedRate(activeSupportRate(state, role));
  }
  return effectiveSupportRate(role, pool, base, t.runnerTeaQty);
}

/** One atomic dollar edit. No percentage, sales, eligibility, or unrelated role changes. */
export function editSupportPayout(state: ServiceState, result: Settlement, id: string, value: string, mode: SupportPayoutMode): ServiceState {
  const target = state.support.find(person => person.id === id);
  if (!target || !value.trim()) return state;
  const role = target.role;
  const staff = state.support.filter(person => person.role === role);
  const recipients = result.employees.filter(person => person.role === role);
  // Edits change the exact entitlement; display rounding never becomes an override.
  const amounts = new Map(recipients.map(person => [person.id, person.actualCents - (person.cashRoundingCents ?? 0)]));
  if (staff.some(person => !amounts.has(person.id))) throw new Error('Review the support roster before adjusting payouts.');
  const next = cents(value, 'Payout');
  if (next === amounts.get(id) || (state.supportCashMode === 'whole' && next === recipients.find(person => person.id === id)?.actualCents)) return state;
  if (!eligible(target)) throw new Error('Select an eligible runner assignment before editing this payout.');
  const pool = rolePayoutPool(state, result, role);
  const exactPool = sum([...amounts.values()]);
  // Genuine equal-share rounding is less than the number of recipients per pool.
  if (pool.reserveCents >= 200) throw new Error('Review missing runner assignments or hours before adjusting this pool.');
  if (state.supportKeepEqual?.[role]) {
    if (mode === 'fixed-pool') throw new Error('Turn off Equal pay to redistribute a fixed pool.');
    for (const person of staff) amounts.set(person.id, next);
  } else if (mode === 'fixed-pool') {
    if (next > exactPool) throw new Error('Payout exceeds the available pool. Choose Change total to increase it.');
    const others = staff.filter(person => person.id !== id && eligible(person));
    const unavailable = staff.filter(person => person.id !== id && !eligible(person));
    const remaining = exactPool - next - sum(unavailable.map(person => amounts.get(person.id)!));
    if (remaining < 0 || (!others.length && remaining !== 0)) throw new Error('No other eligible recipient can absorb this adjustment. Choose Change total.');
    const weights = others.map(person => amounts.get(person.id)!);
    const shares = allocate(remaining, weights.some(Boolean) ? weights : others.map(() => 1));
    others.forEach((person, index) => amounts.set(person.id, shares[index]!));
    amounts.set(id, next);
  } else {
    amounts.set(id, next);
  }
  if ([...amounts.values()].some(amount => !Number.isSafeInteger(amount) || amount < 0 || amount > 100_000_000)) {
    throw new Error('A resulting payout is outside the supported amount range.');
  }
  return {
    ...state,
    supportManualRemainderCents: { ...state.supportManualRemainderCents, [role]: pool.reserveCents },
    support: state.support.map(person => person.role === role && (mode === 'fixed-pool' || state.supportKeepEqual?.[role] || person.id === id)
      ? { ...person, override: inputDollars(amounts.get(person.id)!) } : person),
  };
}
