import { serverLocation, supportLocation, supportFieldId, miscFieldId, cocktailLocation, exclusionFieldId } from './validation-targets.ts';
import { independentRunnerShares, runnerEligibility, runnerTeaQuantity, runnerTeaPool } from './runner-pools.ts';
import { ROLE_ORDER } from './defaults.ts';
import { roleAbsent } from './attendance.ts';
import { miscShares } from './misc-tipouts.ts';
import { duplicateDisplayNames, employeeNameKey } from './employee-names.ts';
import { allocate, cents, equalSupportShares, hourUnits, numberOf } from './money.ts';
import { activeSupportRate, percentageTipoutCents, supportRateBasisPoints } from './support-rates.ts';
import { roleRoundingReserve } from './support-payout-edits.ts';
import { cocktailTotalCents } from './cocktails.ts';
import { allocateServerFirst, exceedsServerPayerLimit } from './tipout-allocation.ts';
import { preferPracticalSupportSplits } from './support-split-preference.ts';
import { allocateServerTargets, alternateEqualTargets } from './server-rounding.ts';
import { wholeDollarCents, wholeEqualShare } from './support-cash-mode.ts';

type ParsedServer = { id: string; name: string; tips: number; hours: number; salesCents: number };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ROLES = ROLE_ORDER;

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
  if (state.servers.length + (state.settlementOnlyServers?.length ?? 0) > 50 || state.support.length > 100) addIssue('Too many report or support rows.', { tab:'reports', fieldId:'server-report-list', label:'Reports · Employee count' });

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
    const rowSigQty = readQuantity(server.signatureQty, `${name} standard signature quantity`, loc('signatureQty','Signature tea qty'));
    const rowUpgradeQty = readQuantity(server.signatureUpgradeQty, `${name} upgraded signature quantity`, loc('signatureUpgradeQty','Signature upgrade qty'));
    const rowCaviarQty = readQuantity(server.caviarQty ?? '', `${name} caviar service quantity`, loc('caviarQty','Caviar service qty'));
    // POS reports standard and upgraded tea as distinct, additive quantities.
    signatureStandardQty += rowSigQty;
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
    if (state.serverSplit === 'hours' && state.supportRoundingVersion === 2 && !server.hours.trim()) {
      addIssue(`${name}: enter shift hours (0 if no hourly share).`, loc('hours','Shift hours'));
    }
    const hours = state.serverSplit === 'hours' ? readHours(server.hours, `${name} shift hours`, loc('hours','Shift hours')) : 0;
    sales += rowSales; tips += rowTips; food += rowFood; liquor += rowLiquor;
    signatureQty += rowSigQty + rowUpgradeQty; excluded += rowExcluded;
    parsed.push({ id: server.id, name, tips: rowTips, hours, salesCents: rowSales });
  }
  const serverNames = new Set(state.servers.map(server => employeeNameKey(server.name)));
  for (const server of state.settlementOnlyServers ?? []) {
    const nameKey = employeeNameKey(server.name);
    const name = displayNames.get(server.id) ?? (server.name.trim() || 'Settlement-only server');
    if (!nameKey) addIssue('Enter a name for each settlement-only server.');
    else if (serverNames.has(nameKey)) addIssue(`${name}: already on the server list. Edit the existing entry instead.`);
    serverNames.add(nameKey);
    if (state.serverSplit === 'hours' && !server.hours.trim()) {
      addIssue(`${name}: enter shift hours (0 if no hourly share).`);
    }
    const hours = state.serverSplit === 'hours' ? readHours(server.hours, `${name} shift hours`) : 0;
    parsed.push({ id: server.id, name, tips: 0, hours, salesCents: 0 });
  }
  for (const drink of state.drinks) {
    if (!drink.name.trim()) addIssue('Give every excluded cocktail a name or remove it.', cocktailLocation(drink.id,'Unnamed cocktail','name'));
    if (drink.price.trim()) readMoney(drink.price, `${drink.name} unit price`, cocktailLocation(drink.id,drink.name,'price'));
  }
  const eligibleLiquor = Math.max(0, liquor - excluded);
  const busserCount = state.support.filter(e => e.role === 'busser').length;
  const runnerTeaQty = runnerTeaQuantity(signatureQty,caviarQty);
  const runnerTeaPoolCents = roleAbsent(state,'runner') ? 0 : runnerTeaPool(signatureQty,caviarQty);
  const runnerFoodPoolCents = roleAbsent(state,'runner') ? 0 : percentageTipoutCents(food,rateBasisPoints.runner);
  const pools: Record<Role, number> = {
    busser: busserCount ? percentageTipoutCents(sales, rateBasisPoints.busser) : 0,
    // Tea rule: 3% of $30 per signature item plus the selected percentage of cocktail food sales.
    runner: roleAbsent(state, 'runner') ? 0 : runnerTeaPoolCents + runnerFoodPoolCents,
    bartender: roleAbsent(state, 'bartender') ? 0 : barTipoutCents,
    host: roleAbsent(state, 'host') ? 0 : percentageTipoutCents(sales, rateBasisPoints.host),
  };
  const wholeSupport = state.supportCashMode === 'whole';
  const strictEqual = state.supportRoundingVersion === 1 && !wholeSupport;
  const realRecipients = state.supportRoundingVersion === 2;
  const employees: CalculatedEmployee[] = [];
  let supportRemainderCents = 0;
  const actualByRole: Record<Role, number> = { busser: 0, runner: 0, bartender: 0, host: 0 };
  for (const role of ROLES) {
    const staff = state.support.filter(e => e.role === role);
    if (!staff.length) {
      if (pools[role] > 0) addIssue(`Add a ${role} recipient or review the ${role} tipout rule.`, supportLocation(role, role + ' · Add recipient'));
      continue;
    }
    const divideByHours = state.supportSplitByHours[role];
    // Explicit Equal pay remains exact. Otherwise give the whole role pool to
    // eligible people using largest remainder (one-cent differences allowed).
    const exactRole = strictEqual || (realRecipients && state.supportKeepEqual?.[role] === true);
    const employeeLoc = (person: SupportEmployee, field: string, label: string) => supportLocation(role, (displayNames.get(person.id) ?? (person.name || role)) + ' · ' + label, supportFieldId(person.id,field));
    const weights = role !== 'runner' && divideByHours
      ? staff.map(e => readHours(e.eligibleHours, `${e.name || role} eligible hours`, employeeLoc(e,'hours','Eligible hours')))
      : staff.map(() => 1);
    if (role !== 'runner' && divideByHours && pools[role] > 0 && sum(weights) === 0) {
      addIssue(`Enter eligible hours for ${role} recipients or turn off Divide by hours.`, employeeLoc(staff[0]!,'hours','Eligible hours'));
    }
    const independent = role === 'runner'
      ? independentRunnerShares(staff, runnerTeaPoolCents, runnerFoodPoolCents, state.runnerTeaSplitByHours ?? divideByHours, divideByHours,
          (message, person, field) => addIssue(message, person && field
            ? employeeLoc(person, field, field === 'teaHours' ? 'Tea hours' : field === 'foodHours' ? 'Cocktail food hours' : 'Eligibility')
            : supportLocation(role, 'Food runners · Eligibility')), exactRole)
      : undefined;
    const shares = independent
      ? independent.tea.map((value, index) => value + independent.food[index]!)
      : exactRole && !divideByHours ? equalSupportShares(pools[role], staff.map(() => true)) : allocate(pools[role], weights);
    const roleStart = employees.length;
    for (const [index, employee] of staff.entries()) {
      if (!employee.name.trim()) addIssue(`Enter a name for each ${role} recipient.`, employeeLoc(employee,'name','Name'));
      const exact = employee.override.trim() === '' ? shares[index]! : readMoney(employee.override, `${employee.name} payout override`, employeeLoc(employee,'payout','Payout'));
      let actual = wholeSupport ? wholeDollarCents(exact) : exact;
      if (wholeSupport && exactRole && !employee.override.trim()) {
        if (role !== 'runner' && !divideByHours) actual = wholeEqualShare(pools[role], staff.length);
        // Runner pools remain independent; combine their unrounded equal shares
        // before rounding the recipient once. Hour-weighted pools keep their cent allocation.
        if (independent) {
          const teaByHours = state.runnerTeaSplitByHours ?? divideByHours;
          const teaCount = Math.max(1, staff.filter(person => runnerEligibility(person,'tea')).length);
          const foodCount = Math.max(1, staff.filter(person => runnerEligibility(person,'food')).length);
          const teaNumerator = teaByHours ? independent.tea[index]! * teaCount : runnerEligibility(employee,'tea') ? runnerTeaPoolCents : 0;
          const foodNumerator = divideByHours ? independent.food[index]! * foodCount : runnerEligibility(employee,'food') ? runnerFoodPoolCents : 0;
          actual = Math.ceil((teaNumerator * foodCount + foodNumerator * teaCount) / (teaCount * foodCount * 100)) * 100;
        }
      }
      actualByRole[role] += actual;
      employees.push({ ...employee, name: displayNames.get(employee.id) ?? employee.name, suggestedCents: shares[index]!, actualCents: actual, ...(wholeSupport ? {cashRoundingCents:actual-exact} : {}), ...(independent ? {runnerTeaCents:independent.tea[index]!,runnerFoodCents:independent.food[index]!} : {}) });
    }
    if (!wholeSupport) supportRemainderCents += roleRoundingReserve(state, role, pools[role], employees.slice(roleStart));
    if ((strictEqual || realRecipients) && state.supportKeepEqual?.[role] && new Set(employees.slice(roleStart).map(person => person.actualCents)).size > 1) {
      addIssue('Equal pay requires identical payouts. Edit one payout or turn off Equal pay.', employeeLoc(staff[0]!, 'payout', 'Payout'));
    }
  }
  const miscAmounts = miscShares(state.miscTipouts ?? [], sales, strictEqual);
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
    const actual = wholeSupport && share && !share.error ? wholeEqualShare(share.poolCents, share.count) : amount;
    employees.push({ id: item.id, role: 'misc', name: displayNames.get(item.id) ?? item.name,
      outlet: '', eligibleHours: '', override: '', suggestedCents: amount, actualCents: actual, ...(wholeSupport ? {cashRoundingCents:actual-amount} : {}) });
  }
  if (strictEqual) {
    const groups = new Set<string>();
    for (const item of state.miscTipouts ?? []) {
      if (!item.splitGroupId || groups.has(item.splitGroupId)) continue;
      groups.add(item.splitGroupId);
      const share = miscAmounts.get(item.id);
      if (share && !share.error) supportRemainderCents += share.poolCents % share.count;
    }
  }
  if (supportRemainderCents > 0) {
    let id = 'support-pool-rounding';
    while (employees.some(person => person.id === id)) id += '-';
    employees.push({id, name:'Support pool (rounding remainder)',role:'misc',outlet:'',eligibleHours:'',override:'',
      suggestedCents:supportRemainderCents,actualCents:supportRemainderCents});
  }
  const supportCents = sum(employees.map(e => e.actualCents));
  const serverPoolCents = tips - supportCents;
  if (serverPoolCents < 0) addIssue(wholeSupport ? 'Rounded support tipouts exceed reported server tips. Choose Exact total or review payouts.' : 'Actual support tipouts exceed reported server tips. Review support payouts and reported card tips.');
  if (state.serverSplit === 'hours' && parsed.length && sum(parsed.map(s => s.hours)) === 0) addIssue('Enter server hours to use hourly distribution.', serverLocation(parsed[0]!.id,parsed[0]!.name,'hours','Shift hours'));
  // In v2 any undistributable exact-equal residue stays in server tips. No
  // synthetic recipient, and never award more than the ordinary rounding share.
  let targets = serverPoolCents >= 0 ? allocateServerTargets(serverPoolCents,
    state.serverSplit === 'equal' ? parsed.map(() => 1) : parsed.map(s => s.hours),
    parsed.map(s => s.id), realRecipients ? state.serverRoundingSeed : undefined) : parsed.map(() => 0);
  // Calculate final targets first, then reserve server shortfalls before support payouts.
  // Follow the visible role hierarchy, then employee order within each role.
  // Raw insertion order can differ from the roster when attendance roles are added later.
  const employeeById = new Map(employees.map(employee => [employee.id, employee]));
  const orderedRecipients = [...ROLE_ORDER.flatMap(role => state.support.filter(person => person.role === role)), ...(state.miscTipouts ?? [])]
    .map(staff => employeeById.get(staff.id))
    .filter((employee): employee is CalculatedEmployee => employee !== undefined);
  // Include the explicitly reserved support rounding amount in the same
  // allocation and reconciliation as every other support obligation.
  for (const person of employees) if (!orderedRecipients.includes(person)) orderedRecipients.push(person);
  const emptyPlan = {paid: parsed.map(() => 0), assignments: [], transfers: []};
  const allocatePlan = (candidate: number[]) => allocateServerFirst(parsed, candidate, orderedRecipients, emptyPlan, undefined, wholeSupport);
  let baseline = errors.length ? emptyPlan : allocatePlan(targets);
  // The random tie-break must not prevent an otherwise feasible checkout.
  // Retry the original deterministic tie order if the seeded targets fail.
  if (realRecipients && !errors.length && !baseline.assignments.length && !baseline.transfers.length &&
      (supportCents > 0 || parsed.some((server,i) => server.tips !== targets[i]))) {
    const originalTargets = allocateServerTargets(serverPoolCents,
      state.serverSplit === 'equal' ? parsed.map(() => 1) : parsed.map(s => s.hours), parsed.map(s => s.id));
    if (originalTargets.some((amount,i) => amount !== targets[i])) {
      const alternative = allocatePlan(originalTargets);
      if (alternative.assignments.length || alternative.transfers.length ||
          (supportCents === 0 && parsed.every((server,i) => server.tips === originalTargets[i]))) {
        targets = originalTargets;
        baseline = alternative;
      }
    }
  }
  if (wholeSupport && !errors.length && state.serverSplit === 'equal' && supportCents > 0 && !baseline.assignments.length) {
    for (const alternativeTargets of alternateEqualTargets(serverPoolCents, parsed.map(server => server.tips), targets)) {
      const alternative = allocatePlan(alternativeTargets);
      if (alternative.assignments.length) { targets = alternativeTargets; baseline = alternative; break; }
    }
  }
  const plan = !wholeSupport && state.supportSplitPreferenceVersion === 1 ? preferPracticalSupportSplits(baseline) : baseline;
  const { paid, assignments, transfers } = plan;
  const invalidTransfer = transfers.some(transfer => {
    const from = parsed.findIndex(server => server.id === transfer.fromId);
    const to = parsed.findIndex(server => server.id === transfer.toId);
    return from < 0 || to < 0 || from === to || parsed[from]!.tips <= targets[from]! ||
      parsed[to]!.tips >= targets[to]! || paid[to]! > 0 ||
      transfers.some(other => other.fromId === transfer.toId);
  });
  const allocationFailed = !errors.length && (invalidTransfer || exceedsServerPayerLimit(plan) ||
      (supportCents > 0 || parsed.some((server,i) => server.tips !== targets[i])) &&
      !assignments.length && !transfers.length);
  if (allocationFailed) {
    addIssue(wholeSupport ? 'No whole-dollar support payment plan found within server payout and payer limits. Choose Exact total to use cents or review the payouts.' : 'No valid settlement found: pay only genuine server shortfalls, never fund another server’s support payments, and use at most two incoming payers per recipient. The allocator could not find a valid plan; review individual balances and payout constraints.');
  }
  if (!errors.length && ((wholeSupport && assignments.some(payment => payment.cents % 100 !== 0)) || sum(paid) !== supportCents ||
      sum(assignments.map(payment => payment.cents)) !== supportCents ||
      employees.some(person => {
        const payments = assignments.filter(payment => payment.employeeId === person.id);
        return new Set(payments.map(payment => payment.serverId)).size > 2 ||
          sum(payments.map(payment => payment.cents)) !== person.actualCents;
      }))) {
    addIssue('Support payments failed reconciliation.');
  }

  const serverSettlements: ServerSettlement[] = parsed.map((server, i) => {
    const transferInCents = sum(transfers.filter(t => t.toId === server.id).map(t => t.cents));
    const transferOutCents = sum(transfers.filter(t => t.fromId === server.id).map(t => t.cents));
    return {
      id: server.id, name: server.name, reportedCents: server.tips, hours: server.hours / 100, salesCents: server.salesCents,
      supportPaidCents: paid[i]!, transferInCents, transferOutCents,
      takeHomeCents: server.tips - paid[i]! + transferInCents - transferOutCents,
      targetCents: targets[i]!,
    };
  });
  if (!errors.length && (sum(serverSettlements.map(x => x.takeHomeCents)) !== serverPoolCents ||
      serverSettlements.some(x => x.takeHomeCents !== x.targetCents))) addIssue('Settlement failed reconciliation.');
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
