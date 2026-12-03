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
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0 || n > 24 || Math.round(n * 100) !== n * 100) {
    throw new Error(`${label} must be between 0 and 24 in 0.01-hour steps.`);
  }
  return Math.round(n * 100);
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

/** Format a valid whole-dollar or partial-cent entry when editing finishes.
 * Blank/invalid input remains untouched for normal form validation. */
export const formatDollarInput = (value: string): string => {
  const clean = value.trim();
  if (!clean || !/^\d+(?:\.\d{0,2})?$/.test(clean)) return value;
  try {
    return inputDollars(cents(clean.endsWith('.') ? clean.slice(0, -1) : clean));
  } catch {
    return value;
  }
};
