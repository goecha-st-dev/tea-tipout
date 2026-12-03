import { serverLocation, supportLocation, supportFieldId, miscFieldId, cocktailLocation, exclusionFieldId } from './validation-targets.ts';
import { independentRunnerShares, runnerTeaQuantity, runnerTeaPool } from './runner-pools.ts';
import { ROLE_ORDER } from './defaults.ts';
import { roleAbsent } from './attendance.ts';
import { miscShares } from './misc-tipouts.ts';
import { duplicateDisplayNames } from './employee-names.ts';
import { allocate, cents, hourUnits, numberOf } from './money.ts';
import { activeSupportRate, percentageTipoutCents, supportRateBasisPoints, signatureRunnerTipoutCents } from './support-rates.ts';
import { cocktailTotalCents } from './cocktails.ts';
import { rebalanceWaterfall } from './waterfall-rebalance.ts';
import { allocateSupportPaydown } from './support-paydown.ts';

type ParsedServer = { id: string; name: string; tips: number; hours: number };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ROLES = ROLE_ORDER;

/** Tea and cocktail food pools use independent weights. Keep legacy penny allocation
 * when both pools have identical eligibility and weighting. */
export function runnerShares(
  staff: SupportEmployee[], teaCents: number, foodCents: number,
  teaByHours: boolean, foodByHours: boolean,
  readHours: (value: string, label: string, person: SupportEmployee) => number, errors: string[],
): number[] {
  const hours = staff.map(person => {
    if (!teaByHours && (!foodByHours || person.runnerTeaOnly)) return null;
    if (!person.eligibleHours.trim()) return null;
    const errorCount = errors.length;
    const units = readHours(person.eligibleHours, `${person.name || 'runner'} eligible hours`, person);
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
  const issues: ValidationIssue[] = [];
  const addIssue = (message: string, location?: ValidationLocation) => { errors.push(message); issues.push({ message, location }); };
  const err = (message: string, location?: ValidationLocation) => { addIssue(message, location); return 0; };
  const readMoney = (value: string, label: string, location?: ValidationLocation) => {
    try { return cents(value, label); } catch (e) { return err((e as Error).message, location); }
  };
  const readHours = (value: string, label: string, location?: ValidationLocation) => {
    try { return hourUnits(value, label); } catch (e) { return err((e as Error).message, location); }
  };
  const readQuantity = (value: string, label: string, location?: ValidationLocation) => {
    try { return numberOf(value, label); } catch (e) { return err((e as Error).message, location); }
  };
  const rateBasisPoints = {} as Record<Role, number>;
  for (const role of ROLES) {
    try {
      rateBasisPoints[role] = supportRateBasisPoints(activeSupportRate(state, role), `${role} tipout percentage`);
    } catch (error) {
      addIssue(error instanceof Error ? error.message : 'Invalid support percentage.', supportLocation(role, role + ' · Tipout %', 'support-rate-' + role));
      rateBasisPoints[role] = 0;
    }
  }
  if (!state.servers.length) addIssue('Add at least one server.', { tab:'reports', fieldId:'server-report-list', label:'Reports · Add server' });
  if (state.servers.length > 50 || state.support.length > 100) addIssue('Too many report or support rows.', { tab:'reports', fieldId:'server-report-list', label:'Reports · Employee count' });

  const parsed: ParsedServer[] = [];
  let sales = 0, tips = 0, food = 0, liquor = 0, signatureQty = 0;
  let signatureUpgradeQty = 0, signatureStandardQty = 0, caviarQty = 0;
  let excludedQty = 0, excluded = 0, barTipoutCents = 0;
  const displayNames = duplicateDisplayNames(state);
  for (const [index, server] of state.servers.entries()) {
    const name = displayNames.get(server.id) ?? (server.name.trim() || `Server ${index + 1}`);
    const loc = (field: string, label: string) => serverLocation(server.id, name, field, label);
    if (!server.name.trim()) addIssue(`Server ${index + 1}: enter a name.`, loc('name','Server name'));
    if (!server.reportedTips.trim()) addIssue(`${name}: enter reported credit-card tips (0 if none).`, loc('reportedTips','Card tips'));
    const rowSales = readMoney(server.netSales, `${name} net sales`, loc('netSales','Net sales'));
    const rowTips = readMoney(server.reportedTips, `${name} reported tips`, loc('reportedTips','Card tips'));
    const rowFood = readMoney(server.cocktailFoodSales, `${name} cocktail food sales`, loc('cocktailFoodSales','Cocktail food'));
    const rowLiquor = readMoney(server.liquorSales, `${name} liquor sales`, loc('liquorSales','Liquor sales'));
    const rowSigQty = readQuantity(server.signatureQty, `${name} total signature quantity`, loc('signatureQty','Signature tea qty'));
    const rowUpgradeQty = readQuantity(server.signatureUpgradeQty, `${name} upgraded signature quantity`, loc('signatureUpgradeQty','Upgraded tea qty'));
    const rowCaviarQty = readQuantity(server.caviarQty ?? '', `${name} caviar service quantity`, loc('caviarQty','Caviar service qty'));
    if (rowUpgradeQty > rowSigQty) {
      addIssue(`${name}: upgraded signature quantity cannot exceed total signature quantity.`, loc('signatureUpgradeQty','Upgraded tea qty'));
    }
    signatureStandardQty += Math.max(0, rowSigQty - rowUpgradeQty);
    signatureUpgradeQty += rowUpgradeQty;
    caviarQty += rowCaviarQty;
    const rowExcluded = sum(state.drinks.map(drink => {
      const exclusionLocation: ValidationLocation = { tab:'reports', serverId:server.id, fieldId:exclusionFieldId(server.id,drink.id), label:name + ' · ' + (drink.name || 'Excluded cocktail') + ' quantity' };
      const legacy = readMoney(server.excludedSales[drink.id] ?? '', `${name} saved ${drink.name} amount`, { ...exclusionLocation, fieldId:'legacy-exclusions-' + server.id, label:name + ' · Saved cocktail amounts' });
      try { excludedQty += numberOf(server.excludedQuantities[drink.id] ?? '0', `${name} ${drink.name} quantity`); } catch { /* Reported by the cocktail price calculation below. */ }
      let byQuantity = 0;
      try {
        byQuantity = cocktailTotalCents(
          server.excludedQuantities[drink.id] ?? '',
          drink.price,
          `${name} ${drink.name}`
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Invalid excluded cocktail entry.';
        addIssue(message, message.includes('unit price') ? cocktailLocation(drink.id, drink.name || 'Unnamed cocktail','price') : exclusionLocation);
      }
      return legacy + byQuantity;
    }));
    if (rowExcluded > rowLiquor) addIssue(`${name}: excluded cocktail sales ($${(rowExcluded / 100).toFixed(2)}) exceed liquor sales ($${(rowLiquor / 100).toFixed(2)}). Check saved dollar exclusions and quantities.`, loc('liquorSales','Liquor sales and exclusions'));
    barTipoutCents += percentageTipoutCents(Math.max(0, rowLiquor - rowExcluded), rateBasisPoints.bartender);
    const hours = state.serverSplit === 'hours' ? readHours(server.hours, `${name} shift hours`, loc('hours','Shift hours')) : 0;
    sales += rowSales; tips += rowTips; food += rowFood; liquor += rowLiquor;
    signatureQty += rowSigQty; excluded += rowExcluded;
    parsed.push({ id: server.id, name, tips: rowTips, hours });
  }
  for (const drink of state.drinks) {
    if (!drink.name.trim()) addIssue('Give every excluded cocktail a name or remove it.', cocktailLocation(drink.id,'Unnamed cocktail','name'));
    if (drink.price.trim()) readMoney(drink.price, `${drink.name} unit price`, cocktailLocation(drink.id,drink.name,'price'));
  }
  const eligibleLiquor = Math.max(0, liquor - excluded);
  const busserCount = state.support.filter(e => e.role === 'busser').length;
  const runnerTeaQty = runnerTeaQuantity(state,signatureQty,caviarQty);
  const runnerTeaPoolCents = roleAbsent(state,'runner') ? 0 : runnerTeaPool(state,signatureQty,caviarQty);
  const runnerFoodPoolCents = roleAbsent(state,'runner') ? 0 : percentageTipoutCents(food,rateBasisPoints.runner);
  const pools: Record<Role, number> = {
    busser: busserCount ? percentageTipoutCents(sales, rateBasisPoints.busser) : 0,
    // Tea rule: $0.30 per signature item plus the selected percentage of cocktail food sales.
    runner: roleAbsent(state, 'runner') ? 0 : runnerTeaPoolCents + runnerFoodPoolCents,
    bartender: roleAbsent(state, 'bartender') ? 0 : barTipoutCents,
    host: roleAbsent(state, 'host') ? 0 : percentageTipoutCents(sales, rateBasisPoints.host),
  };
  const employees: CalculatedEmployee[] = [];
  const actualByRole: Record<Role, number> = { busser: 0, runner: 0, bartender: 0, host: 0 };
  for (const role of ROLES) {
    const staff = state.support.filter(e => e.role === role);
    if (!staff.length) {
      if (pools[role] > 0) addIssue(`Add a ${role} recipient or review the ${role} tipout rule.`, supportLocation(role, role + ' · Add recipient'));
      continue;
    }
    const divideByHours = state.supportSplitByHours[role];
    const employeeLoc = (person: SupportEmployee, field: string, label: string) => supportLocation(role, (displayNames.get(person.id) ?? (person.name || role)) + ' · ' + label, supportFieldId(person.id,field));
    const weights = role !== 'runner' && divideByHours
      ? staff.map(e => readHours(e.eligibleHours, `${e.name || role} eligible hours`, employeeLoc(e,'hours','Eligible hours')))
      : staff.map(() => 1);
    if (role !== 'runner' && divideByHours && pools[role] > 0 && sum(weights) === 0) {
      addIssue(`Enter eligible hours for ${role} recipients or turn off Divide by hours.`, employeeLoc(staff[0]!,'hours','Eligible hours'));
    }
    const runnerErrors: string[] = [];
    const runnerLocations = new Map<number, ValidationLocation>();
    const independent = role === 'runner' && state.runnerPoolsV2 ? independentRunnerShares(staff,runnerTeaPoolCents,runnerFoodPoolCents,state.runnerTeaSplitByHours ?? divideByHours,divideByHours,(message,person,field) => addIssue(message,person && field ? employeeLoc(person,field,field === 'teaHours' ? 'Tea hours' : field === 'foodHours' ? 'Cocktail food hours' : 'Eligibility') : supportLocation(role,'Food runners · Eligibility'))) : undefined;
    const shares = independent ? independent.tea.map((value,index)=>value+independent.food[index]!) : role === 'runner'
      ? runnerShares(staff, signatureRunnerTipoutCents(signatureQty), percentageTipoutCents(food, rateBasisPoints.runner),
          state.runnerTeaSplitByHours ?? divideByHours, divideByHours, (value,label,person) => {
            try { return hourUnits(value,label); } catch (error) {
              runnerLocations.set(runnerErrors.length,employeeLoc(person,'hours','Eligible hours'));
              runnerErrors.push((error as Error).message); return 0;
            }
          }, runnerErrors)
      : allocate(pools[role], weights);
    for (const [index,message] of runnerErrors.entries()) {
      const location = runnerLocations.get(index);
      const eligible = staff.filter(person => message.includes('signature tea') || !person.runnerTeaOnly);
      const missing = eligible.find(person => !person.eligibleHours.trim());
      addIssue(message, location ?? (missing && message.startsWith('Enter eligible hours') ? employeeLoc(missing,'hours','Eligible hours') : supportLocation(role,'Food runners · Tipout and eligibility')));
    }
    for (const [index, employee] of staff.entries()) {
      if (!employee.name.trim()) addIssue(`Enter a name for each ${role} recipient.`, employeeLoc(employee,'name','Name'));
      const actual = employee.override.trim() === '' ? shares[index]! : readMoney(employee.override, `${employee.name} payout override`, employeeLoc(employee,'payout','Payout'));
      actualByRole[role] += actual;
      employees.push({ ...employee, name: displayNames.get(employee.id) ?? employee.name, suggestedCents: shares[index]!, actualCents: actual, ...(independent ? {runnerTeaCents:independent.tea[index]!,runnerFoodCents:independent.food[index]!} : {}) });
    }
  }
  const miscAmounts = miscShares(state.miscTipouts ?? [], sales);
  for (const item of state.miscTipouts ?? []) {
    const miscLoc = (field: string, label: string) => supportLocation('misc', (displayNames.get(item.id) ?? (item.name || 'Miscellaneous recipient')) + ' · ' + label, miscFieldId(item.id,field));
    if (!item.name.trim()) addIssue('Enter a name for each miscellaneous recipient.', miscLoc('name','Name'));
    const share = miscAmounts.get(item.id);
    const amount = share?.cents ?? 0;
    if (share?.error && !errors.includes(share.error)) {
      let field = item.mode === 'percentage' ? 'percentage' : item.mode === 'quantity' ? 'quantity' : 'amount';
      if (item.mode === 'quantity' && item.quantity.trim()) { try { numberOf(item.quantity,'Quantity'); field = 'unitAmount'; } catch { /* Quantity needs correction. */ } }
      addIssue(share.error, miscLoc(field, field === 'unitAmount' ? 'Amount per item' : field === 'percentage' ? 'Tipout %' : field === 'quantity' ? 'Quantity' : 'Amount'));
    }
    employees.push({ id: item.id, role: 'misc', name: displayNames.get(item.id) ?? item.name,
      outlet: '', eligibleHours: '', override: '', suggestedCents: amount, actualCents: amount });
  }
  const supportCents = sum(employees.map(e => e.actualCents));
  const serverPoolCents = tips - supportCents;
  if (serverPoolCents < 0) addIssue('Actual support tipouts exceed reported server tips. Review support payouts and reported card tips.');
  if (state.serverSplit === 'hours' && parsed.length && sum(parsed.map(s => s.hours)) === 0) addIssue('Enter server hours to use hourly distribution.', serverLocation(parsed[0]!.id,parsed[0]!.name,'hours','Shift hours'));
  const targets = serverPoolCents >= 0 ? allocate(serverPoolCents, state.serverSplit === 'equal' ? parsed.map(() => 1) : parsed.map(s => s.hours)) : parsed.map(() => 0);
  // Pay support down from each server's surplus over their final take-home target.
  // Only the net difference is then settled through server-to-server transfers.
  // Follow the visible role hierarchy, then employee order within each role.
  // Raw insertion order can differ from the roster when attendance roles are added later.
  const employeeById = new Map(employees.map(employee => [employee.id, employee]));
  const orderedRecipients = [...ROLE_ORDER.flatMap(role => state.support.filter(person => person.role === role)), ...(state.miscTipouts ?? [])]
    .map(staff => employeeById.get(staff.id))
    .filter((employee): employee is CalculatedEmployee => employee !== undefined);
  const initialWaterfall = allocateSupportPaydown(parsed, targets, orderedRecipients);
  const { paid, assignments, transfers } = rebalanceWaterfall(parsed, targets, initialWaterfall);
  if (sum(paid) !== supportCents ||
      sum(assignments.map(payment => payment.cents)) !== supportCents ||
      employees.some(person => {
        const payments = assignments.filter(payment => payment.employeeId === person.id);
        return new Set(payments.map(payment => payment.serverId)).size > 2 ||
          sum(payments.map(payment => payment.cents)) !== person.actualCents;
      })) {
    addIssue('Support payments failed reconciliation.');
  }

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
      serverSettlements.some(x => x.takeHomeCents !== x.targetCents)) addIssue('Settlement failed reconciliation.');
  return {
    errors, issues,
    totals: {
      salesCents: sales, tipsCents: tips, foodCents: food, liquorCents: liquor,
      signatureQty, signatureUpgradeQty, signatureStandardQty, caviarQty,
      excludedQty, excludedCents: excluded,
      eligibleLiquorCents: eligibleLiquor, busserPoolCents: pools.busser,
      runnerPoolCents: pools.runner, runnerTeaQty, runnerTeaPoolCents, runnerFoodPoolCents, bartenderPoolCents: pools.bartender,
      hostPoolCents: pools.host, supportCents, serverPoolCents,
    },
    employees, assignments, transfers, servers: serverSettlements,
  };
}
