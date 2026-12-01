import { cents, numberOf, percent } from './money.ts';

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
