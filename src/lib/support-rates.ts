/** Tea runner tipout: 3% of the fixed $30 item basis, in integer cents. */
export const SIGNATURE_RUNNER_ITEM_BASE_CENTS = 3000;
export const SIGNATURE_RUNNER_RATE_BASIS_POINTS = 300;
export const SIGNATURE_RUNNER_CENTS = SIGNATURE_RUNNER_ITEM_BASE_CENTS * SIGNATURE_RUNNER_RATE_BASIS_POINTS / 10000;
export const signatureRunnerSalesCents = (quantity: number): number => quantity * SIGNATURE_RUNNER_ITEM_BASE_CENTS;
export const signatureRunnerTipoutCents = (quantity: number): number =>
  percentageTipoutCents(signatureRunnerSalesCents(quantity), SIGNATURE_RUNNER_RATE_BASIS_POINTS);

/** Tipout percentages are parsed as integer hundredths of one percentage point. */
export const standardSupportRate = (role: Role, busserCount: number): string => {
  switch (role) {
    case 'busser': return String(busserCount + 1);
    case 'runner': return '5';
    case 'bartender': return '5';
    case 'host': return '1';
  }
};

/** A missing or blank override always uses the original formula. */
export const activeSupportRate = (state: ServiceState, role: Role): string => {
  const original = standardSupportRate(
    role,
    state.support.filter(employee => employee.role === 'busser').length
  );
  const custom = state.supportRateOverrides[role];
  return custom === undefined || custom.trim() === '' ? original : custom;
};

/** Accept 0..100% with at most two decimals, e.g. 6, 6.5, 6.25. */
export const supportRateBasisPoints = (value: string, label = 'Tipout percentage'): number => {
  const text = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new Error(`${label} must be a percentage from 0 to 100 with at most 2 decimals.`);
  }
  const [whole = '0', fraction = ''] = text.split('.');
  const points = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(points) || points > 10000) {
    throw new Error(`${label} must be between 0% and 100%.`);
  }
  return points;
};

/** Half-up rounding at a cent, consistent with previous whole-percent rules. */
export const percentageTipoutCents = (salesCents: number, basisPoints: number): number => {
  if (!Number.isSafeInteger(salesCents) || salesCents < 0 ||
      !Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 10000) {
    throw new Error('Invalid support tipout calculation.');
  }
  return Math.floor((salesCents * basisPoints + 5000) / 10000);
};

export const formattedRate = (rate: string): string => {
  try {
    return `${(supportRateBasisPoints(rate) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
  } catch {
    return 'Check rate';
  }
};
