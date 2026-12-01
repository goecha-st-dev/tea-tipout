import { cents, numberOf, percent } from './money.ts';
import { cocktailTotalCents } from './cocktails.ts';

/** Informational ratio only. Never used to allocate or round tipout payments. */
export const tipToSalesRatio = (reportedTips: string, netSales: string): string => {
  try {
    const sales = cents(netSales, 'Net sales');
    const tips = cents(reportedTips, 'Reported tips');
    return sales === 0 ? '—' : `${((tips / sales) * 100).toFixed(1)}%`;
  } catch {
    return 'Check amounts';
  }
};

export const runnerTipPreview = (signatureQty: string, cocktailFoodSales: string) => {
  const signatureCents = numberOf(signatureQty, 'Signature tea quantity') * 30;
  const cocktailFoodCents = percent(cents(cocktailFoodSales, 'Cocktail food sales'), 5);
  return { signatureCents, cocktailFoodCents, totalCents: signatureCents + cocktailFoodCents };
};

/** Actual support payouts as a share of total reported server card tips. */
export const supportToServerTipsRatio = (supportCents: number, tipsCents: number): string => {
  if (!Number.isFinite(supportCents) || !Number.isFinite(tipsCents) || tipsCents < 0) {
    return 'Check amounts';
  }
  return tipsCents === 0 ? '—' : `${((supportCents / tipsCents) * 100).toFixed(1)}%`;
};

// Use the same per-server rounding rule as the settlement bartender pool.
export const bartenderTipPreview = (server: ServerReport, drinks: DrinkPreset[]) => {
  const liquorCents = cents(server.liquorSales, 'Liquor sales');
  const excludedCents = drinks.reduce((total, drink) => total
    + cocktailTotalCents(server.excludedQuantities[drink.id] ?? '0', drink.price, drink.name)
    + cents(server.excludedSales[drink.id] ?? '', `${drink.name} saved exclusion`), 0);
  const eligibleCents = liquorCents - excludedCents;
  if (eligibleCents < 0) {
    throw new Error('Cocktail exclusions exceed liquor sales.');
  }
  return { liquorCents, excludedCents, eligibleCents, tipoutCents: percent(eligibleCents, 5) };
};
