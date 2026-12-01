import { allocate, cents, hourUnits, numberOf } from './money.ts';
import { activeSupportRate, percentageTipoutCents, supportRateBasisPoints } from './support-rates.ts';
import { cocktailTotalCents } from './cocktails.ts';
import { chainTransfers } from './transfers.ts';

type ParsedServer = { id: string; name: string; tips: number; hours: number };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ROLES: Role[] = ['busser', 'runner', 'bartender', 'host'];

/** Pure calculation: never saves data, makes network calls, or moves money. */
export function calculateSettlement(state: ServiceState): Settlement {
  const errors: string[] = [];
  const err = (message: string) => { errors.push(message); return 0; };
  const readMoney = (value: string, label: string) => {
    try { return cents(value, label); } catch (e) { return err((e as Error).message); }
  };
  const readHours = (value: string, label: string) => {
    try { return hourUnits(value, label); } catch (e) { return err((e as Error).message); }
  };
  const readQuantity = (value: string, label: string) => {
    try { return numberOf(value, label); } catch (e) { return err((e as Error).message); }
  };
  const rateBasisPoints = {} as Record<Role, number>;
  for (const role of ROLES) {
    try {
      rateBasisPoints[role] = supportRateBasisPoints(activeSupportRate(state, role), `${role} tipout percentage`);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Invalid support percentage.');
      rateBasisPoints[role] = 0;
    }
  }
  if (!state.servers.length) errors.push('Add at least one server.');
  if (state.servers.length > 50 || state.support.length > 100) errors.push('Too many report or support rows.');

  const parsed: ParsedServer[] = [];
  let sales = 0, tips = 0, food = 0, liquor = 0, signatureQty = 0;
  let signatureUpgradeQty = 0, signatureStandardQty = 0;
  let signatureStandardSales = 0, signatureUpgradeSales = 0;
  let cocktailFoodQty = 0, excludedQty = 0, excluded = 0, barTipoutCents = 0;
  const standardPriceCents = readMoney(state.signaturePrice, 'Standard signature tea price');
  const upgradePriceCents = readMoney(state.signatureUpgradePrice, 'Upgraded signature tea price');
  const names = new Set<string>();
  for (const [index, server] of state.servers.entries()) {
    const name = server.name.trim() || `Server ${index + 1}`;
    if (!server.name.trim()) errors.push(`Server ${index + 1}: enter a name.`);
    if (names.has(name.toLowerCase())) errors.push(`Duplicate server name: ${name}.`);
    names.add(name.toLowerCase());
    if (!server.reportedTips.trim()) errors.push(`${name}: enter reported credit-card tips (0 if none).`);
    const rowSales = readMoney(server.netSales, `${name} net sales`);
    const rowTips = readMoney(server.reportedTips, `${name} reported tips`);
    const rowFood = readMoney(server.cocktailFoodSales, `${name} cocktail food sales`);
    const rowCocktailFoodQty = readQuantity(server.cocktailFoodQty, `${name} cocktail food quantity`);
    const rowLiquor = readMoney(server.liquorSales, `${name} liquor sales`);
    const rowSigQty = readQuantity(server.signatureQty, `${name} total signature quantity`);
    const rowUpgradeQty = readQuantity(server.signatureUpgradeQty, `${name} upgraded signature quantity`);
    if (rowUpgradeQty > rowSigQty) {
      errors.push(`${name}: upgraded signature quantity cannot exceed total signature quantity.`);
    }
    const rowStandardQty = Math.max(0, rowSigQty - rowUpgradeQty);
    if (rowStandardQty > 0 && !state.signaturePrice.trim()) {
      errors.push('Enter the standard signature tea price on the settlement page.');
    }
    if (rowUpgradeQty > 0 && !state.signatureUpgradePrice.trim()) {
      errors.push('Enter the upgraded signature tea price on the settlement page.');
    }
    signatureStandardQty += rowStandardQty;
    signatureUpgradeQty += rowUpgradeQty;
    signatureStandardSales += rowStandardQty * standardPriceCents;
    signatureUpgradeSales += rowUpgradeQty * upgradePriceCents;
    const rowExcluded = sum(state.drinks.map(drink => {
      const legacy = readMoney(server.excludedSales[drink.id] ?? '', `${name} saved ${drink.name} amount`);
      try { excludedQty += numberOf(server.excludedQuantities[drink.id] ?? '0', `${name} ${drink.name} quantity`); } catch { /* Reported by the cocktail price calculation below. */ }
      let byQuantity = 0;
      try {
        byQuantity = cocktailTotalCents(
          server.excludedQuantities[drink.id] ?? '',
          drink.price,
          `${name} ${drink.name}`
        );
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Invalid excluded cocktail entry.');
      }
      return legacy + byQuantity;
    }));
    if (rowExcluded > rowLiquor) errors.push(`${name}: excluded cocktail sales ($${(rowExcluded / 100).toFixed(2)}) exceed liquor sales ($${(rowLiquor / 100).toFixed(2)}). Check saved dollar exclusions and quantities.`);
    barTipoutCents += percentageTipoutCents(Math.max(0, rowLiquor - rowExcluded), rateBasisPoints.bartender);
    const hours = state.serverSplit === 'hours' ? readHours(server.hours, `${name} shift hours`) : 0;
    sales += rowSales; tips += rowTips; food += rowFood; liquor += rowLiquor;
    signatureQty += rowSigQty; cocktailFoodQty += rowCocktailFoodQty; excluded += rowExcluded;
    parsed.push({ id: server.id, name, tips: rowTips, hours });
  }
  if (state.drinks.some(d => !d.name.trim())) errors.push('Give every excluded cocktail a name or remove it.');
  for (const drink of state.drinks) {
    if (drink.price.trim()) readMoney(drink.price, `${drink.name} unit price`);
  }
  const eligibleLiquor = Math.max(0, liquor - excluded);
  const busserCount = state.support.filter(e => e.role === 'busser').length;
  const pools: Record<Role, number> = {
    busser: busserCount ? percentageTipoutCents(sales, rateBasisPoints.busser) : 0,
    // Tea rule: $0.30 per signature item plus the selected percentage of cocktail food sales.
    runner: signatureQty * 30 + percentageTipoutCents(food, rateBasisPoints.runner),
    bartender: barTipoutCents,
    host: percentageTipoutCents(sales, rateBasisPoints.host),
  };
  const employees: CalculatedEmployee[] = [];
  const actualByRole: Record<Role, number> = { busser: 0, runner: 0, bartender: 0, host: 0 };
  for (const role of ROLES) {
    const staff = state.support.filter(e => e.role === role);
    if (!staff.length) {
      if (pools[role] > 0) errors.push(`Add a ${role} recipient or review the ${role} tipout rule.`);
      continue;
    }
    const divideByHours = state.supportSplitByHours[role];
    const weights = divideByHours
      ? staff.map(e => readHours(e.eligibleHours, `${e.name || role} eligible hours`))
      : staff.map(() => 1);
    if (divideByHours && pools[role] > 0 && sum(weights) === 0) {
      errors.push(`Enter eligible hours for ${role} recipients or turn off Divide by hours.`);
    }
    const shares = allocate(pools[role], weights);
    for (const [index, employee] of staff.entries()) {
      if (!employee.name.trim()) errors.push(`Enter a name for each ${role} recipient.`);
      const actual = employee.override.trim() === '' ? shares[index]! : readMoney(employee.override, `${employee.name} payout override`);
      actualByRole[role] += actual;
      employees.push({ ...employee, suggestedCents: shares[index]!, actualCents: actual });
    }
  }
  const supportCents = sum(employees.map(e => e.actualCents));
  const serverPoolCents = tips - supportCents;
  if (serverPoolCents < 0) errors.push('Actual support tipouts exceed reported server tips.');
  if (state.serverSplit === 'hours' && parsed.length && sum(parsed.map(s => s.hours)) === 0) errors.push('Enter server hours to use hourly distribution.');
  const targets = serverPoolCents >= 0 ? allocate(serverPoolCents, state.serverSplit === 'equal' ? parsed.map(() => 1) : parsed.map(s => s.hours)) : parsed.map(() => 0);
  const paid = parsed.map(() => 0);
  const assignments: SupportAssignment[] = [];

  // Assign complete payouts, highest first, to the server with the most remaining surplus.
  // When necessary, later server-to-server transfers fund that server before support is paid.
  for (const employee of [...employees].sort((a, b) => b.actualCents - a.actualCents || a.name.localeCompare(b.name))) {
    if (!employee.actualCents || !parsed.length) continue;
    let best = 0;
    for (let i = 1; i < parsed.length; i++) {
      const capacity = parsed[i]!.tips - targets[i]! - paid[i]!;
      const bestCapacity = parsed[best]!.tips - targets[best]! - paid[best]!;
      if (capacity > bestCapacity) best = i;
    }
    paid[best] = (paid[best] ?? 0) + employee.actualCents;
    assignments.push({ employeeId: employee.id, employeeName: employee.name, role: employee.role, serverId: parsed[best]!.id, serverName: parsed[best]!.name, cents: employee.actualCents });
  }

  const balances = parsed.map((server, index) => ({
    id: server.id,
    balance: server.tips - paid[index]! - targets[index]!,
  }));
  // One incoming (and at most one outgoing) transfer per server.
  // A relay server can receive before paying another server.
  const transfers = chainTransfers(balances);
  const serverSettlements: ServerSettlement[] = parsed.map((server, i) => {
    const transferInCents = sum(transfers.filter(t => t.toId === server.id).map(t => t.cents));
    const transferOutCents = sum(transfers.filter(t => t.fromId === server.id).map(t => t.cents));
    return {
      id: server.id, name: server.name, reportedCents: server.tips, hours: server.hours / 100,
      supportPaidCents: paid[i]!, transferInCents, transferOutCents,
      takeHomeCents: server.tips - paid[i]! + transferInCents - transferOutCents,
      targetCents: targets[i]!,
    };
  });
  if (sum(serverSettlements.map(x => x.takeHomeCents)) !== serverPoolCents ||
      serverSettlements.some(x => x.takeHomeCents !== x.targetCents)) errors.push('Settlement failed reconciliation.');
  return {
    errors,
    totals: {
      salesCents: sales, tipsCents: tips, foodCents: food, liquorCents: liquor,
      signatureQty, signatureUpgradeQty, signatureStandardQty,
      signatureStandardSalesCents: signatureStandardSales,
      signatureUpgradeSalesCents: signatureUpgradeSales,
      cocktailFoodQty, excludedQty,
      signatureSalesCents: signatureStandardSales + signatureUpgradeSales, excludedCents: excluded,
      eligibleLiquorCents: eligibleLiquor, busserPoolCents: pools.busser,
      runnerPoolCents: pools.runner, bartenderPoolCents: pools.bartender,
      hostPoolCents: pools.host, supportCents, serverPoolCents,
    },
    employees, assignments, transfers, servers: serverSettlements,
  };
}
