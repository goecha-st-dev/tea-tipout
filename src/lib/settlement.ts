import { ROLE_ORDER } from './defaults.ts';
import { roleAbsent } from './attendance.ts';
import { miscShares } from './misc-tipouts.ts';
import { duplicateDisplayNames } from './employee-names.ts';
import { allocate, cents, hourUnits, numberOf } from './money.ts';
import { activeSupportRate, percentageTipoutCents, supportRateBasisPoints, signatureRunnerTipoutCents } from './support-rates.ts';
import { cocktailTotalCents } from './cocktails.ts';
import { directTransfers } from './transfers.ts';
import { allocateSupportPaydown } from './support-paydown.ts';

type ParsedServer = { id: string; name: string; tips: number; hours: number };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ROLES = ROLE_ORDER;

/** Tea and cocktail food pools use independent weights. Keep legacy penny allocation
 * when both pools have identical eligibility and weighting. */
export function runnerShares(
  staff: SupportEmployee[], teaCents: number, foodCents: number,
  teaByHours: boolean, foodByHours: boolean,
  readHours: (value: string, label: string) => number, errors: string[],
): number[] {
  const hours = staff.map(person => {
    if (!teaByHours && (!foodByHours || person.runnerTeaOnly)) return null;
    if (!person.eligibleHours.trim()) return null;
    const errorCount = errors.length;
    const units = readHours(person.eligibleHours, `${person.name || 'runner'} eligible hours`);
    return errors.length === errorCount ? units : null;
  });
  const weightsForPool = (poolCents: number, byHours: boolean, eligible: boolean[], pool: 'tea' | 'food'): number[] => {
    const equalWeights = eligible.map(value => value ? 1 : 0);
    if (poolCents === 0 || !byHours) return equalWeights;
    const hourlyWeights = eligible.map((value, index) => value ? hours[index] ?? 0 : 0);
    const incomplete = eligible.some((value, index) => value && hours[index] === null);
    if (equalWeights.some(Boolean) && (incomplete || !hourlyWeights.some(Boolean))) {
      errors.push(pool === 'tea'
        ? 'Enter eligible hours for signature tea runners or turn off Tea by hours.'
        : 'Enter eligible hours for cocktail food runners or turn off Food by hours.');
      // A provisional equal split conserves the pool while finalization stays blocked.
      return equalWeights;
    }
    return hourlyWeights;
  };
  const teaWeights = weightsForPool(teaCents, teaByHours, staff.map(() => true), 'tea');
  const foodEligibility = staff.map(person => !person.runnerTeaOnly);
  const foodWeights = weightsForPool(foodCents, foodByHours, foodEligibility, 'food');
  if (foodCents > 0 && !foodEligibility.some(Boolean)) errors.push('Add an eligible cocktail food runner or set the food tipout rate to 0%.');
  if (teaWeights.every((weight, index) => weight === foodWeights[index])) return allocate(teaCents + foodCents, teaWeights);
  const tea = allocate(teaCents, teaWeights);
  const food = allocate(foodCents, foodWeights);
  return tea.map((amount, index) => amount + food[index]!);
}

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
  let signatureUpgradeQty = 0, signatureStandardQty = 0, caviarQty = 0;
  let excludedQty = 0, excluded = 0, barTipoutCents = 0;
  const displayNames = duplicateDisplayNames(state);
  for (const [index, server] of state.servers.entries()) {
    const name = displayNames.get(server.id) ?? (server.name.trim() || `Server ${index + 1}`);
    if (!server.name.trim()) errors.push(`Server ${index + 1}: enter a name.`);
    if (!server.reportedTips.trim()) errors.push(`${name}: enter reported credit-card tips (0 if none).`);
    const rowSales = readMoney(server.netSales, `${name} net sales`);
    const rowTips = readMoney(server.reportedTips, `${name} reported tips`);
    const rowFood = readMoney(server.cocktailFoodSales, `${name} cocktail food sales`);
    const rowLiquor = readMoney(server.liquorSales, `${name} liquor sales`);
    const rowSigQty = readQuantity(server.signatureQty, `${name} total signature quantity`);
    const rowUpgradeQty = readQuantity(server.signatureUpgradeQty, `${name} upgraded signature quantity`);
    const rowCaviarQty = readQuantity(server.caviarQty ?? '', `${name} caviar service quantity`);
    if (rowUpgradeQty > rowSigQty) {
      errors.push(`${name}: upgraded signature quantity cannot exceed total signature quantity.`);
    }
    signatureStandardQty += Math.max(0, rowSigQty - rowUpgradeQty);
    signatureUpgradeQty += rowUpgradeQty;
    caviarQty += rowCaviarQty;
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
    signatureQty += rowSigQty; excluded += rowExcluded;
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
    runner: roleAbsent(state, 'runner') ? 0 : signatureRunnerTipoutCents(signatureQty) + percentageTipoutCents(food, rateBasisPoints.runner),
    bartender: roleAbsent(state, 'bartender') ? 0 : barTipoutCents,
    host: roleAbsent(state, 'host') ? 0 : percentageTipoutCents(sales, rateBasisPoints.host),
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
    const weights = role !== 'runner' && divideByHours
      ? staff.map(e => readHours(e.eligibleHours, `${e.name || role} eligible hours`))
      : staff.map(() => 1);
    if (role !== 'runner' && divideByHours && pools[role] > 0 && sum(weights) === 0) {
      errors.push(`Enter eligible hours for ${role} recipients or turn off Divide by hours.`);
    }
    const shares = role === 'runner'
      ? runnerShares(staff, signatureRunnerTipoutCents(signatureQty), percentageTipoutCents(food, rateBasisPoints.runner),
          state.runnerTeaSplitByHours ?? divideByHours, divideByHours, readHours, errors)
      : allocate(pools[role], weights);
    for (const [index, employee] of staff.entries()) {
      if (!employee.name.trim()) errors.push(`Enter a name for each ${role} recipient.`);
      const actual = employee.override.trim() === '' ? shares[index]! : readMoney(employee.override, `${employee.name} payout override`);
      actualByRole[role] += actual;
      employees.push({ ...employee, name: displayNames.get(employee.id) ?? employee.name, suggestedCents: shares[index]!, actualCents: actual });
    }
  }
  const miscAmounts = miscShares(state.miscTipouts ?? [], sales);
  for (const item of state.miscTipouts ?? []) {
    if (!item.name.trim()) errors.push('Enter a name for each miscellaneous recipient.');
    const share = miscAmounts.get(item.id);
    const amount = share?.cents ?? 0;
    if (share?.error && !errors.includes(share.error)) errors.push(share.error);
    employees.push({ id: item.id, role: 'misc', name: displayNames.get(item.id) ?? item.name,
      outlet: '', eligibleHours: '', override: '', suggestedCents: amount, actualCents: amount });
  }
  const supportCents = sum(employees.map(e => e.actualCents));
  const serverPoolCents = tips - supportCents;
  if (serverPoolCents < 0) errors.push('Actual support tipouts exceed reported server tips.');
  if (state.serverSplit === 'hours' && parsed.length && sum(parsed.map(s => s.hours)) === 0) errors.push('Enter server hours to use hourly distribution.');
  const targets = serverPoolCents >= 0 ? allocate(serverPoolCents, state.serverSplit === 'equal' ? parsed.map(() => 1) : parsed.map(s => s.hours)) : parsed.map(() => 0);
  // Pay support down from each server's surplus over their final take-home target.
  // Only the net difference is then settled through server-to-server transfers.
  // Follow the visible role hierarchy, then employee order within each role.
  // Raw insertion order can differ from the roster when attendance roles are added later.
  const employeeById = new Map(employees.map(employee => [employee.id, employee]));
  const orderedRecipients = [...ROLE_ORDER.flatMap(role => state.support.filter(person => person.role === role)), ...(state.miscTipouts ?? [])]
    .map(staff => employeeById.get(staff.id))
    .filter((employee): employee is CalculatedEmployee => employee !== undefined);
  const { paid, assignments } = allocateSupportPaydown(parsed, targets, orderedRecipients);
  if (sum(paid) !== supportCents ||
      sum(assignments.map(payment => payment.cents)) !== supportCents ||
      employees.some(person => {
        const payments = assignments.filter(payment => payment.employeeId === person.id);
        return new Set(payments.map(payment => payment.serverId)).size > 2 ||
          sum(payments.map(payment => payment.cents)) !== person.actualCents;
      })) {
    errors.push('Support payments failed reconciliation.');
  }

  const balances = parsed.map((server, index) => ({
    id: server.id,
    balance: server.tips - paid[index]! - targets[index]!,
  }));
  // Direct transfers only: no pass-through servers and no unnecessary relays.
  const transfers = directTransfers(balances);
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
      signatureQty, signatureUpgradeQty, signatureStandardQty, caviarQty,
      excludedQty, excludedCents: excluded,
      eligibleLiquorCents: eligibleLiquor, busserPoolCents: pools.busser,
      runnerPoolCents: pools.runner, bartenderPoolCents: pools.bartender,
      hostPoolCents: pools.host, supportCents, serverPoolCents,
    },
    employees, assignments, transfers, servers: serverSettlements,
  };
}
