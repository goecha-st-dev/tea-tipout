/** Money is stored as integer cents throughout. Never use floats for allocation. */
export function cents(value: string, label = 'Amount'): number {
  const cleaned = value.trim();
  if (!cleaned) return 0;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`${label} must be a non-negative amount with up to 2 decimals.`);
  }
  const [dollars = '0', pennies = ''] = cleaned.split('.');
  const valueCents = Number(dollars) * 100 + Number(pennies.padEnd(2, '0'));
  if (!Number.isSafeInteger(valueCents) || valueCents > 100_000_000) {
    throw new Error(`${label} is too large.`);
  }
  return valueCents;
}

export function numberOf(value: string, label: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  if (!/^\d+$/.test(trimmed)) throw new Error(`${label} must be a whole number.`);
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n > 1_000_000) throw new Error(`${label} is too large.`);
  return n;
}

/** Hours converted to hundredths for deterministic proportional splits. */
export function hourUnits(value: string, label: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    throw new Error(`${label} must be between 0 and 24 in 0.01-hour steps.`);
  }
  const [whole = '0', fraction = ''] = trimmed.split('.');
  const units = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(units) || units > 2400) {
    throw new Error(`${label} must be between 0 and 24 in 0.01-hour steps.`);
  }
  return units;
}

export function percent(valueCents: number, rate: number): number {
  return Math.floor((valueCents * rate + 50) / 100);
}

/** Largest-remainder allocation; exact cent conservation, deterministic tie breaks. */
export function allocate(total: number, weights: number[]): number[] {
  if (!Number.isSafeInteger(total) || total < 0 || weights.some(w => !Number.isSafeInteger(w) || w < 0)) {
    throw new Error('Invalid allocation values.');
  }
  const denominator = weights.reduce((a, b) => a + b, 0);
  if (!denominator) return weights.map(() => 0);
  const parts = weights.map((weight, index) => {
    const numerator = BigInt(total) * BigInt(weight);
    return { index, quotient: Number(numerator / BigInt(denominator)), remainder: numerator % BigInt(denominator) };
  });
  let remainder = total - parts.reduce((a, x) => a + x.quotient, 0);
  const ranked = [...parts].sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  for (const part of ranked) { if (remainder-- <= 0) break; parts[part.index]!.quotient++; }
  return parts.map(x => x.quotient);
}

export const usd = (valueCents: number): string =>
  (valueCents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const inputDollars = (valueCents: number): string => (valueCents / 100).toFixed(2);

/** Format existing persisted dollar values for display without changing their meaning. */
export const formatDollarInput = (value: string): string => {
  const clean = value.trim();
  if (!clean || !/^\d+(?:\.\d{0,2})?$/.test(clean)) return value;
  try {
    return inputDollars(cents(clean.endsWith('.') ? clean.slice(0, -1) : clean));
  } catch {
    return value;
  }
};

/** Parse an entire pasted US dollar amount, not a sequence of keypad cents. */
export const moneyFromPaste = (text: string): string | null => {
  const clean = text.trim();
  if (!/^\$?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(clean)) return null;
  const dollars = clean.replace(/[$,]/g, '');
  try {
    return inputDollars(cents(dollars.startsWith('.') ? '0' + dollars : dollars));
  } catch {
    return null;
  }
};

/** Numeric keypad: each typed digit is one cent (1234 -> $12.34). */
export const moneyFromDigits = (text: string): string | null => {
  const digits = text.replace(/\D/g, '');
  if (!digits) return '';
  const amount = Number(digits);
  return Number.isSafeInteger(amount) && amount <= 100_000_000
    ? inputDollars(amount)
    : null;
};

/** One backspace removes the right-most cent digit. Zero can be cleared. */
export const backspaceMoney = (value: string): string => {
  try {
    const current = cents(value);
    return current === 0 ? '' : inputDollars(Math.floor(current / 10));
  } catch {
    return '';
  }
};

/** A calculated payout is visible until the user clears the field to enter a replacement.
 * An empty manual override still means calculated payout in persisted service data. */
export const moneyInputDisplayValue = (
  value: string, calculatedValue: string | undefined, clearedWhileEditing: boolean,
): string => formatDollarInput(value || (clearedWhileEditing ? '' : calculatedValue ?? ''));

/** Equal support payouts never award a remainder cent to a support recipient.
 * Settlement records unallocated cents in the support pool; eligible=false receives zero. */
export function equalSupportShares(total: number, eligible: readonly boolean[]): number[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Invalid support pool.');
  const count = eligible.filter(Boolean).length;
  const share = count ? Math.floor(total / count) : 0;
  return eligible.map(value => value ? share : 0);
}
