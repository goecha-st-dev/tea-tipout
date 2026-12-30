import { miscShares } from './misc-tipouts.ts';
import { roleAbsent } from './attendance.ts';
import { usd } from './money.ts';
import { SIGNATURE_RUNNER_ITEM_BASE_CENTS, SIGNATURE_RUNNER_RATE_BASIS_POINTS, activeSupportRate, formattedRate } from './support-rates.ts';
import { ROLE_ORDER, roleName } from './defaults.ts';
import { checkoutTotals, effectiveSupportRate, supportToServerTipsRatio } from './analytics.ts';

/** Shared snapshot, printable PDF and message use the same financial source. */
export const settlementSummaryLines = (state: ServiceState, result: Settlement): string[] => {
  const t = result.totals;
  return [
    'Tipout Studio | Service Settlement',
    `Service date: ${state.date}`,
    `Servers: ${result.servers.length} | Support recipients: ${result.employees.length}`,
    '',
    `Total server sales: ${usd(t.salesCents)}`,
    `Reported card tips: ${usd(t.tipsCents)}`,
    `Actual support paid: ${usd(t.supportCents)} (${supportToServerTipsRatio(t.supportCents, t.tipsCents)} of card tips)`,
    ...(state.supportCashMode === 'whole' ? [`Support payout: Whole dollars (round up); adjustment +${usd(result.employees.reduce((sum, person) => sum + (person.cashRoundingCents ?? 0), 0))}`] : []),
    `Server take-home pool: ${usd(t.serverPoolCents)}`,
    '',
    'Server totals (actual settlement, includes incoming):',
    ...result.servers.map(server => `${server.name}: ${usd(server.takeHomeCents)} actual settlement`),
  ];
};

const eligibleBase = (role: Role, result: Settlement): number => {
  const t = result.totals;
  if (role === 'runner') return t.foodCents;
  if (role === 'bartender') return t.eligibleLiquorCents;
  return t.salesCents;
};

/** Complete receipt lines for file export. Does not recalculate or redistribute tips. */
export const settlementDetailLines = (state: ServiceState, result: Settlement): string[] => {
  const t = result.totals;
  const lines = [
    ...settlementSummaryLines(state, result),
    '',
    '## Tea and sales breakdown',
    `Signature tea items: ${t.signatureQty} (standard: ${t.signatureStandardQty}, upgraded: ${t.signatureUpgradeQty})`,
    `Caviar services: ${t.caviarQty}`,
    roleAbsent(state, 'runner')
      ? `Runner tea pool: ${usd(t.runnerTeaPoolCents)} (not working)`
      : `Runner tea pool: ${t.runnerTeaQty} items x ${usd(SIGNATURE_RUNNER_ITEM_BASE_CENTS)} x ${formattedRate(String(SIGNATURE_RUNNER_RATE_BASIS_POINTS / 100))} = ${usd(t.runnerTeaPoolCents)}`,
    roleAbsent(state, 'runner')
      ? `Cocktail food pool: ${usd(t.runnerFoodPoolCents)} (not working)`
      : `Cocktail food pool: ${usd(t.foodCents)} x ${formattedRate(activeSupportRate(state, 'runner'))} = ${usd(t.runnerFoodPoolCents)}`,
    `Cocktail food sales: ${usd(t.foodCents)}`,
    `Liquor sales: ${usd(t.liquorCents)}`,
    `Excluded cocktails: ${t.excludedQty} items / ${usd(t.excludedCents)}`,
    `Eligible liquor sales: ${usd(t.eligibleLiquorCents)}`,
    '',
    '## Support payout reconciliation',
  ];

  for (const role of ROLE_ORDER) {
    if (roleAbsent(state, role)) continue;
    const recipients = result.employees.filter(employee => employee.role === role);
    const actual = recipients.reduce((sum, person) => sum + person.actualCents, 0);
    lines.push(
      `${roleName[role]}: actual ${usd(actual)}, effective ${effectiveSupportRate(role, actual, eligibleBase(role, result), t.runnerTeaQty)}`,
    );
    for (const employee of recipients) {
      lines.push(`  ${employee.name} (${employee.outlet || role}): ${usd(employee.actualCents)}`);
    }
  }

  const miscAmounts = miscShares(state.miscTipouts ?? [], t.salesCents, state.supportRoundingVersion === 1);
  for (const person of result.employees.filter(employee => employee.role === 'misc')) {
    lines.push(`Miscellaneous · ${person.name}: ${usd(person.actualCents)}`);
    const item = state.miscTipouts?.find(item => item.id === person.id);
    const description = item?.description?.trim();
    if (item?.roleLabel?.trim()) lines.push(`  Role: ${item.roleLabel.trim()}`);
    if (description) lines.push(`  Description: ${description}`);
    const share = miscAmounts.get(person.id);
    if (share && share.count > 1) lines.push(`  Shared pool: ${usd(share.poolCents)} among ${share.count} recipients`);
  }
  lines.push('', '## Server checkout instructions');
  for (const server of result.servers) {
    lines.push(
      '',
      `### ${server.name}`,
      `  Reported card tips: ${usd(server.reportedCents)}`,
      ...(state.serverSplit === 'hours' ? [`  Shift hours: ${server.hours}`, `  Hourly take-home target: ${usd(server.targetCents)}`] : []),
    );
    const outgoing = result.transfers.filter(transfer => transfer.fromId === server.id);
    const assigned = result.assignments.filter(assignment => assignment.serverId === server.id);
    for (const assignment of assigned) {
      lines.push(`  Pay ${assignment.employeeName} (${assignment.role}) ${usd(assignment.cents)}`);
    }
    for (const transfer of outgoing) {
      lines.push(`  Transfer ${usd(transfer.cents)} to ${result.servers.find(person => person.id === transfer.toId)?.name ?? 'server'}`);
    }
    lines.push(`  Total support paid: ${usd(server.supportPaidCents)}`);
    lines.push(`  Total outgoing tipouts: ${usd(checkoutTotals(server).outgoingCents)}`);
    lines.push(`  Report take-home: ${usd(checkoutTotals(server).reportTakeHomeCents)}`);
  }
  lines.push('', '## Server totals and incoming transfers (not checkout paperwork)');
  for (const server of result.servers) {
    lines.push(`### ${server.name}`, `  Report take-home: ${usd(checkoutTotals(server).reportTakeHomeCents)}`);
    for (const transfer of result.transfers.filter(item => item.toId === server.id)) {
      lines.push(`  Receive ${usd(transfer.cents)} from ${result.servers.find(person => person.id === transfer.fromId)?.name ?? 'server'}`);
    }
    lines.push(`  Actual settlement: ${usd(server.takeHomeCents)}`);
  }
  lines.push(`Total actual server settlement: ${usd(t.serverPoolCents)}`);
  lines.push('', 'Tipout Studio records settlement instructions. It does not transfer funds.');
  return lines;
};
