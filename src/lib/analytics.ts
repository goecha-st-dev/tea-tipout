import { cents, numberOf } from './money.ts';
import { percentageTipoutCents, supportRateBasisPoints, signatureRunnerTipoutCents } from './support-rates.ts';
import { cocktailTotalCents } from './cocktails.ts';

/** Shared display-only percentage, never used to allocate money. */
const formatAmountRatio = (amountCents: number, baseCents: number): string => {
  if (!Number.isFinite(amountCents) || !Number.isFinite(baseCents) || baseCents < 0) return 'Check amounts';
  return baseCents === 0 ? '—' : `${((amountCents / baseCents) * 100).toFixed(1)}%`;
};

/** Informational ratio only. Never used to allocate or round tipout payments. */
export const tipToSalesRatio = (reportedTips: string, netSales: string): string => {
  try {
    const sales = cents(netSales, 'Net sales');
    const tips = cents(reportedTips, 'Reported tips');
    return formatAmountRatio(tips, sales);
  } catch {
    return 'Check amounts';
  }
};

export const runnerTipPreview = (signatureQty: string, cocktailFoodSales: string, rate = '5', caviarQty = '0', upgradeQty = '0') => {
  const signatureCents = signatureRunnerTipoutCents(numberOf(signatureQty, 'Standard signature tea quantity') + numberOf(upgradeQty, 'Upgraded tea quantity') + numberOf(caviarQty,'Caviar service quantity'));
  const cocktailFoodCents = percentageTipoutCents(cents(cocktailFoodSales, 'Cocktail food sales'), supportRateBasisPoints(rate));
  return { signatureCents, cocktailFoodCents, totalCents: signatureCents + cocktailFoodCents };
};

/** Actual support payouts as a share of total reported server card tips. */
export const supportToServerTipsRatio = (supportCents: number, tipsCents: number): string =>
  formatAmountRatio(supportCents, tipsCents);

/** Aggregate sales rates from the canonical settlement, not an average of
 * individual percentages. Gross can remain available while support is incomplete;
 * net is unavailable until the settlement reconciles. */
export function serviceTipSalesRatios(result: Pick<Settlement, 'totals' | 'issues' | 'errors'>, reports: readonly Pick<ServerReport, 'netSales' | 'reportedTips'>[]) {
  const { salesCents, tipsCents, serverPoolCents } = result.totals;
  const inputReady = reports.length > 0 && reports.every(report => report.netSales.trim() && report.reportedTips.trim()) &&
    !result.issues.some(issue => issue.location?.tab === 'reports' && /-(netSales|reportedTips)$/.test(issue.location.fieldId));
  const gross = inputReady && tipsCents >= 0 ? formatAmountRatio(tipsCents, salesCents) : '—';
  const net = inputReady && !result.errors.length && serverPoolCents >= 0 ? formatAmountRatio(serverPoolCents, salesCents) : '—';
  return { gross, net };
}

// Use the same per-server rounding rule as the settlement bartender pool.
export const bartenderTipPreview = (server: ServerReport, drinks: DrinkPreset[], rate = '5') => {
  const liquorCents = cents(server.liquorSales, 'Liquor sales');
  const excludedCents = drinks.reduce((total, drink) => total
    + cocktailTotalCents(server.excludedQuantities[drink.id] ?? '0', drink.price, drink.name)
    + cents(server.excludedSales[drink.id] ?? '', `${drink.name} saved exclusion`), 0);
  const eligibleCents = liquorCents - excludedCents;
  if (eligibleCents < 0) {
    throw new Error('Cocktail exclusions exceed liquor sales.');
  }
  return { liquorCents, excludedCents, eligibleCents, tipoutCents: percentageTipoutCents(eligibleCents, supportRateBasisPoints(rate)) };
};

/** Report-only amounts exclude incoming transfers; settlement balances remain unchanged. */
export const checkoutTotals = (server: Pick<ServerSettlement, 'reportedCents' | 'supportPaidCents' | 'transferOutCents'>) => {
  const outgoingCents = server.supportPaidCents + server.transferOutCents;
  return { outgoingCents, reportTakeHomeCents: server.reportedCents - outgoingCents };
};

/** Effective role-specific tipout rate based on actual payments, including overrides.
 * Runner's fixed $0.90 per signature item is excluded from the percentage portion.
 * This is display-only and never overwrites the configured role rate. */
export const effectiveSupportRate = (
  role: Role, actualCents: number, eligibleBaseCents: number, signatureQty = 0,
): string => {
  const fixedCents = role === 'runner' ? signatureRunnerTipoutCents(signatureQty) : 0;
  const variableCents = actualCents - fixedCents;
  if (![actualCents, eligibleBaseCents, signatureQty].every(Number.isSafeInteger) ||
      actualCents < 0 || eligibleBaseCents < 0 || signatureQty < 0 || variableCents < 0) {
    return '—';
  }
  if (eligibleBaseCents === 0) return variableCents === 0 ? '0.0%' : '—';
  return `${((variableCents / eligibleBaseCents) * 100).toFixed(2)}%`;
};

/** Presentation-only grouping: preserve recipient identity, order and every payer amount. */
export function groupSupportPayments(assignments: readonly SupportAssignment[]) {
  const groups = new Map<string, {
    employeeId: string; employeeName: string; role: PayoutRole;
    totalCents: number; payments: SupportAssignment[];
  }>();
  for (const assignment of assignments) {
    let group = groups.get(assignment.employeeId);
    if (!group) {
      group = { employeeId: assignment.employeeId, employeeName: assignment.employeeName,
        role: assignment.role, totalCents: 0, payments: [] };
      groups.set(assignment.employeeId, group);
    }
    group.totalCents += assignment.cents;
    group.payments.push(assignment);
  }
  return [...groups.values()];
}

/** Receipt-only transfer grouping: no placeholders or zero-value incoming rows. */
export function serverTransferDetails(transfers: readonly Transfer[], serverId: string) {
  const outgoing: Transfer[] = [];
  const incoming: Transfer[] = [];
  for (const transfer of transfers) {
    if (transfer.cents <= 0) continue;
    if (transfer.fromId === serverId) outgoing.push(transfer);
    if (transfer.toId === serverId) incoming.push(transfer);
  }
  return { outgoing, incoming };
}
