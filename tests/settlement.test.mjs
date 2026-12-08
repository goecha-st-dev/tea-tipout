import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, cents, hourUnits } from '../src/lib/money.ts';
import { DEFAULT_DRINKS, initialState } from '../src/lib/defaults.ts';
import { demoState } from './fixtures.mjs';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { normalizeState, settlementCsv } from '../src/lib/storage.ts';
import { standardSupportRate, activeSupportRate, supportRateBasisPoints, percentageTipoutCents } from '../src/lib/support-rates.ts';
import { checkoutTotals, serverTransferDetails, tipToSalesRatio, runnerTipPreview, supportToServerTipsRatio, bartenderTipPreview } from '../src/lib/analytics.ts';
import { newSupport } from '../src/lib/defaults.ts';
import { chainTransfers } from '../src/lib/transfers.ts';

const total = values => values.reduce((a, b) => a + b, 0);
test('exact money parsing and hour validation', () => {
  assert.equal(cents('17.40'), 1740);
  assert.equal(cents('0.03'), 3);
  assert.throws(() => cents('-1.00'));
  assert.throws(() => cents('1.999'));
  assert.equal(hourUnits('4.25', 'Hours'), 425);
  assert.equal(hourUnits('4.17', 'Hours'), 417);
  assert.equal(hourUnits('1.13', 'Hours'), 113);
  assert.equal(hourUnits('8.03', 'Hours'), 803);
  assert.throws(() => hourUnits('1e1', 'Hours'));
  assert.throws(() => hourUnits('4.123', 'Hours'));
});
test('largest remainder never loses pennies', () => {
  assert.deepEqual(allocate(100, [1, 1, 1]), [34, 33, 33]);
  assert.equal(total(allocate(103, [5, 7, 2])), 103);
  assert.deepEqual(allocate(0, [1, 1]), [0, 0]);
});
test('sample: formulas, whole support payments and equal server take-home', () => {
  const r = calculateSettlement(demoState());
  assert.deepEqual(r.errors, []);
  assert.equal(r.totals.tipsCents, 45000);
  assert.equal(r.totals.busserPoolCents, 3600);
  assert.equal(r.totals.runnerPoolCents, 5860);
  assert.equal(r.totals.bartenderPoolCents, 1475);
  assert.equal(r.totals.hostPoolCents, 1800);
  assert.equal(r.totals.supportCents, 12735);
  assert.equal(r.totals.serverPoolCents, 32265);
  assert.equal(r.servers[0].takeHomeCents, 10755);
  assert.ok(r.servers.every(s => s.takeHomeCents === 10755));
  assert.equal(total(r.assignments.map(a => a.cents)), r.totals.supportCents);
  for (const emp of r.employees) {
    const payments = r.assignments.filter(a => a.employeeId === emp.id);
    assert.ok(payments.length <= 2);
    assert.equal(total(payments.map(a => a.cents)), emp.actualCents);
  }
});
test('caviar service quantities contribute 90 cents per item', () => {
  const state = demoState();
  const baseline = calculateSettlement(state);
  state.servers[0].caviarQty = '2';
  state.servers[1].caviarQty = '3';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.caviarQty, 5);
  assert.equal(result.totals.runnerPoolCents, baseline.totals.runnerPoolCents + 450);
  assert.equal(result.totals.supportCents, baseline.totals.supportCents + 450);
  assert.equal(result.totals.serverPoolCents, baseline.totals.serverPoolCents - 450);
  assert.equal(result.totals.runnerFoodPoolCents, baseline.totals.runnerFoodPoolCents);
  assert.equal(result.totals.supportCents + result.totals.serverPoolCents, result.totals.tipsCents);
  assert.ok(settlementCsv(state, result).includes('Caviar service quantity'));
  state.servers[0].caviarQty = '1.5';
  assert.ok(calculateSettlement(state).errors.some(error => error.includes('caviar service quantity') && error.includes('whole number')));
});

test('top service totals use summed POS net sales without double-counting sales categories', () => {
  const state = demoState();
  const original = calculateSettlement(state);
  assert.equal(original.totals.salesCents, 180000);
  assert.equal(original.totals.tipsCents, 45000);
  assert.equal(original.totals.serverPoolCents, original.totals.tipsCents - original.totals.supportCents);

  state.servers[0].netSales = '481.23';
  const updated = calculateSettlement(state);
  assert.equal(updated.totals.salesCents, 180123);
  assert.equal(updated.totals.tipsCents, 45000);
  assert.equal(updated.totals.salesCents - original.totals.salesCents, 123);
});

test('manual payout override changes the server remainder without redistributing support override', () => {
  const state = demoState();
  const host = state.support.find(s => s.role === 'host');
  host.override = '27.13';
  const r = calculateSettlement(state);
  assert.deepEqual(r.errors, []);
  assert.equal(r.employees.find(e => e.id === host.id).actualCents, 2713);
  assert.equal(r.totals.supportCents, 13648);
  assert.equal(total(r.servers.map(s => s.takeHomeCents)), 45000 - 13648);
  assert.ok(Math.max(...r.servers.map(s => s.takeHomeCents)) - Math.min(...r.servers.map(s => s.takeHomeCents)) <= 1);
});
test('hour-based server distribution produces distinct, correctly reconciled take-home', () => {
  const state = demoState(); state.serverSplit = 'hours';
  const r = calculateSettlement(state);
  assert.deepEqual(r.errors, []);
  assert.ok(r.servers[0].takeHomeCents > r.servers[1].takeHomeCents);
  assert.ok(r.servers[1].takeHomeCents > r.servers[2].takeHomeCents);
  assert.equal(total(r.servers.map(s => s.takeHomeCents)), r.totals.serverPoolCents);
});
test('support payouts reconcile with at most two payers even when server tips are low', () => {
  const s = demoState();
  s.servers[0].reportedTips = '2.00';
  s.servers[1].reportedTips = '198.00';
  s.servers[2].reportedTips = '250.00';
  const r = calculateSettlement(s);
  assert.deepEqual(r.errors, []);
  for (const emp of r.employees) {
    const payments = r.assignments.filter(x => x.employeeId === emp.id);
    assert.ok(payments.length <= 2);
    assert.equal(total(payments.map(x => x.cents)), emp.actualCents);
  }
  assert.ok(r.servers.every(x => x.takeHomeCents === x.targetCents));
});
test('blocked when actual support tipout exceeds tips', () => {
  const s = demoState(); s.support[0].override = '999.99';
  const r = calculateSettlement(s);
  assert.ok(r.errors.some(x => x.includes('exceed reported server tips')));
});
test('randomized reconciliation across 1,000 different tip distributions and recipient adjustments', () => {
  let seed = 64120;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2**32; };
  for (let k = 0; k < 1000; k++) {
    const s = demoState();
    // Each random server still reports enough tips to cover the support pool in aggregate.
    s.servers.forEach(x => { x.reportedTips = (40 + Math.floor(rng() * 200)).toFixed(2); x.hours = String(1 + Math.floor(rng() * 14)); });
    if (rng() < .4) s.support[Math.floor(rng() * s.support.length)].override = String(Math.floor(rng() * 30));
    s.serverSplit = rng() < .5 ? 'equal' : 'hours';
    const r = calculateSettlement(s);
    assert.deepEqual(r.errors, [], `Case ${k}: ${r.errors.join('; ')}`);
    assert.equal(total(r.servers.map(x => x.takeHomeCents)), r.totals.serverPoolCents);
    assert.equal(total(r.assignments.map(x => x.cents)), r.totals.supportCents);
    assert.ok(r.servers.every(x => x.takeHomeCents === x.targetCents));
  }
});
test('missing reports are blocked before settlement', () => {
  const r = calculateSettlement(initialState());
  assert.ok(r.errors.length > 0);
});

test('cocktail quantity uses the shared unit price and updates when price changes', () => {
  const state = demoState();
  const initial = calculateSettlement(state);
  assert.deepEqual(initial.errors, []);
  state.servers[0].excludedQuantities.espresso = '2';
  let result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.excludedCents, initial.totals.excludedCents + 3600);
  assert.equal(result.totals.bartenderPoolCents, initial.totals.bartenderPoolCents - 180);

  state.drinks.find(drink => drink.id === 'espresso').price = '20.00';
  result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.excludedCents, initial.totals.excludedCents + 4000);
});

test('cocktails require valid whole quantities and shared prices when used', () => {
  const state = demoState();
  state.servers[0].excludedQuantities.espresso = '1.5';
  assert.ok(calculateSettlement(state).errors.some(error => error.includes('whole number')));
  state.servers[0].excludedQuantities.espresso = '1';
  state.drinks.find(drink => drink.id === 'espresso').price = '';
  assert.ok(calculateSettlement(state).errors.some(error => error.includes('unit price')));
});

test('old dollar exclusions survive migration without silently changing values', () => {
  const old = demoState();
  const expected = calculateSettlement(old).totals.excludedCents;
  const legacy = {
    ...old,
    version: 1,
    drinks: old.drinks.map(({ id, name }) => ({ id, name })),
    servers: old.servers.map(({ excludedQuantities, ...server }) => server),
  };
  const migrated = normalizeState(legacy);
  assert.ok(migrated);
  assert.equal(migrated.version, 6);
  assert.equal(migrated.drinks.find(drink => drink.id === 'espresso').price, '18.00');
  assert.equal(calculateSettlement(migrated).totals.excludedCents, expected);
  assert.deepEqual(migrated.servers[0].excludedQuantities, {});
});

test('new service starts without a server while imported reports retain their server order', () => {
  const empty = initialState('2026-12-02');
  assert.deepEqual(empty.servers, []);
  assert.equal(normalizeState(structuredClone(empty))?.servers.length, 0);
  const imported = normalizeState(structuredClone(demoState()));
  assert.ok(imported);
  assert.deepEqual(imported.servers.map(server => server.name), ['Server A', 'Server B', 'Server C']);
  assert.deepEqual(calculateSettlement(imported).errors, []);
});

test('new service has no example values and uses equal server split', () => {
  const state = initialState('2026-11-30');
  assert.equal(state.serverSplit, 'equal');
  assert.equal(state.servers.length, 0);
  assert.ok(state.support.every(person => person.eligibleHours === ''));
  assert.deepEqual(DEFAULT_DRINKS.map(drink => drink.price), ['18.00', '18.00', '8.00', '15.00']);
});

test('cocktail food sales feed the 5% runner pool directly', () => {
  const state = demoState();
  const baseline = calculateSettlement(state);
  assert.deepEqual(baseline.errors, []);
  assert.equal(baseline.totals.runnerPoolCents, 5860);

  state.servers[0].cocktailFoodSales = '58.00';
  const updated = calculateSettlement(state);
  assert.deepEqual(updated.errors, []);
  assert.equal(updated.totals.runnerPoolCents, baseline.totals.runnerPoolCents - 10);
});

test('v2 food subtotal migrates without changing runner tipout or saved exclusions', () => {
  const state = demoState();
  const original = calculateSettlement(state);
  const { supportSplitByHours, ...withoutModes } = state;
  const oldVersion = {
    ...withoutModes,
    version: 2,
    servers: state.servers.map(({ cocktailFoodSales, ...other }) => other),
  };
  const migrated = normalizeState(oldVersion);
  assert.ok(migrated);
  assert.equal(migrated.version, 6);
  assert.deepEqual(migrated.servers.map(s => s.cocktailFoodSales), ['60.00', '80.00', '60.00']);
  assert.equal(calculateSettlement(migrated).totals.runnerPoolCents, original.totals.runnerPoolCents);
  assert.equal(calculateSettlement(migrated).totals.excludedCents, original.totals.excludedCents);
});

test('host payouts do not require hours unless Divide by hours is enabled', () => {
  const state = demoState();
  state.support.find(person => person.role === 'host').eligibleHours = '';
  state.support.push(newSupport('host', 'Host 2'));

  let result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(person => person.role === 'host').map(person => person.actualCents), [900, 900]);

  state.supportSplitByHours.host = true;
  result = calculateSettlement(state);
  assert.ok(result.errors.some(error => error.includes('eligible hours for host')));

  const hosts = state.support.filter(person => person.role === 'host');
  hosts[0].eligibleHours = '2';
  hosts[1].eligibleHours = '6';
  result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(person => person.role === 'host').map(person => person.actualCents), [450, 1350]);
});

test('zero liquor and zero cocktail exclusions do not cause the liquor-exceeded error', () => {
  const state = demoState();
  for (const server of state.servers) {
    server.liquorSales = '';
    server.excludedSales = {};
    server.excludedQuantities = {};
  }
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.liquorCents, 0);
  assert.equal(result.totals.excludedCents, 0);
  assert.equal(result.totals.bartenderPoolCents, 0);
});

test('legacy dollar exclusions remain explicit when reported liquor sales are zero', () => {
  const state = demoState();
  state.servers[0].liquorSales = '0';
  state.servers[0].excludedQuantities = {};
  const result = calculateSettlement(state);
  assert.ok(result.errors.some(error => error.includes('Check saved dollar exclusions')));
});

test('tip-to-sales ratio and signature quantity calculator handle zero sales', () => {
  assert.equal(tipToSalesRatio('30.00', '150.00'), '20.0%');
  assert.equal(tipToSalesRatio('0', '0'), '—');
  assert.equal(tipToSalesRatio('0', '150.00'), '0.0%');
  assert.deepEqual(runnerTipPreview('2', '58.00'), {
    signatureCents: 180,
    cocktailFoodCents: 290,
    totalCents: 470,
  });
});

test('new service defaults to host equal split and blank cocktail food sales', () => {
  const service = initialState();
  assert.equal(service.version, 6);
  assert.equal(service.supportSplitByHours.host, false);
  assert.equal(service.supportSplitByHours.runner, false);
  assert.equal(service.supportSplitByHours.bartender, false);
  assert.equal(service.serverSplit, 'equal');
  assert.equal(service.servers.length, 0);
});

test('all support role hours stay off unless explicitly opted in on a new service', () => {
  const service = initialState('2026-11-30');
  assert.deepEqual(service.supportSplitByHours, {
    busser: false, runner: false, bartender: false, host: false,
  });
  service.supportSplitByHours.runner = true;
  assert.equal(service.supportSplitByHours.runner, true);
});

test('legacy hourly role configuration remains enabled during v2 migration', () => {
  const state = demoState();
  const { supportSplitByHours, ...old } = state;
  const v2 = {
    ...old,
    version: 2,
    servers: old.servers.map(({ cocktailFoodSales, ...server }) => server),
  };
  const migrated = normalizeState(v2);
  assert.ok(migrated);
  assert.equal(migrated.supportSplitByHours.runner, true);
  assert.equal(migrated.supportSplitByHours.bartender, true);
});

test('excluded cocktails default to zero and calculate bar tipout from remaining liquor', () => {
  const state = demoState();
  const server = state.servers[0];
  server.liquorSales = '100.00';
  server.excludedSales = {};
  server.excludedQuantities = { espresso: '2', aft: '3' };
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  // $100 liquor - (2 x $18) - (3 x $8) = $40 eligible; server contributes $2 bar tipout.
  // Other servers contribute their own 5%-rounded shares.
  assert.equal(result.totals.excludedCents, 3600 + 2400 + 3400 + 1800);
  assert.equal(result.totals.bartenderPoolCents, 200 + 580 + 510);
  assert.equal(state.servers[0].excludedQuantities.kir ?? '0', '0');
});

test('support-to-server-tips ratio uses actual support and handles zero tips', () => {
  assert.equal(supportToServerTipsRatio(1750, 10000), '17.5%');
  assert.equal(supportToServerTipsRatio(0, 10000), '0.0%');
  assert.equal(supportToServerTipsRatio(0, 0), '—');
});

test('per-server rounding in the bartender pool reconciles report calculations', () => {
  const state = demoState();
  state.servers[0].liquorSales = '0.10';
  state.servers[0].excludedSales = {};
  state.servers[1].liquorSales = '0.10';
  state.servers[1].excludedSales = {};
  state.servers[2].liquorSales = '0.10';
  state.servers[2].excludedSales = {};
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.bartenderPoolCents, 3); // 1 cent per server, not 2 cents pooled
});

test('combined bottom server tipout preview agrees with the bartender settlement pool', () => {
  const state = demoState();
  state.servers[0].liquorSales = '580.00';
  state.servers[0].excludedSales = {};
  state.servers[0].excludedQuantities = { espresso: '2', aft: '3', rose: '1' };
  const first = bartenderTipPreview(state.servers[0], state.drinks);
  assert.equal(first.liquorCents, 58000);
  assert.equal(first.excludedCents, 7500);
  assert.equal(first.eligibleCents, 50500);
  assert.equal(first.tipoutCents, 2525);
  const settlement = calculateSettlement(state);
  assert.deepEqual(settlement.errors, []);
  assert.equal(settlement.totals.bartenderPoolCents, state.servers.reduce(
    (total, server) => total + bartenderTipPreview(server, state.drinks).tipoutCents,
    0
  ));
});

test('bar preview returns zero when liquor and excluded cocktails are zero', () => {
  const state = demoState();
  const server = state.servers[0];
  server.liquorSales = '';
  server.excludedSales = {};
  server.excludedQuantities = {};
  assert.deepEqual(bartenderTipPreview(server, state.drinks), {
    liquorCents: 0, excludedCents: 0, eligibleCents: 0, tipoutCents: 0,
  });
});

test('bar preview includes older saved exclusions and rejects exclusions over liquor', () => {
  const state = demoState();
  const server = state.servers[0];
  server.liquorSales = '10.00';
  assert.throws(() => bartenderTipPreview(server, state.drinks), /exceed liquor/);
  server.liquorSales = '100.00';
  const r = bartenderTipPreview(server, state.drinks);
  assert.equal(r.excludedCents, 1300);
  assert.equal(r.tipoutCents, 435);
});

test('final daily totals reconcile quantities and sales without changing support formula', () => {
  const state = demoState();
  state.signatureTotalSales = '1080.00';
  state.servers[0].excludedQuantities.espresso = '2';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.signatureQty, 54);
  assert.equal(result.totals.salesCents, 180000);
  assert.equal(result.totals.signatureUpgradeQty, 0);
  assert.equal(result.totals.signatureStandardQty, 54);
  assert.equal(result.totals.foodCents, 20000);
  assert.equal(result.totals.runnerPoolCents, 5860);
  assert.equal(result.totals.excludedQty, 2);
  assert.equal(result.totals.excludedCents, 10100); // $65 historical + $36 by quantity
  assert.equal(result.totals.runnerPoolCents, 54 * 90 + 1000);
  assert.equal(result.totals.eligibleLiquorCents, result.totals.liquorCents - result.totals.excludedCents);
});

test('v3 saved state migrates to v4 with signature item sales and no fabricated cocktail qty', () => {
  const state = demoState();
  const { signatureTotalSales, ...without } = state;
  const v3 = { ...without, version: 3, servers: state.servers.map(server => ({ ...server })) };
  const upgraded = normalizeState(v3);
  assert.ok(upgraded);
  assert.equal(upgraded.version, 6);
  assert.equal(upgraded.signatureTotalSales, '1080.00');
  assert.ok(upgraded.servers.every(server => !('cocktailFoodQty' in server)));
  const oldTotal = calculateSettlement(state);
  assert.equal(calculateSettlement(upgraded).totals.runnerPoolCents, oldTotal.totals.runnerPoolCents);
});

test('daily totals export contains quantity and support payout reconciliation columns', () => {
  const state = demoState();
  state.signatureTotalSales = '1080.00';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const csv = settlementCsv(state, result);
  assert.match(csv, /"Amount \(\$\)","Quantity","Rate"/);
  assert.match(csv, /"Signature tea quantity"/);
  assert.match(csv, /"Cocktail food sales"/);
  assert.match(csv, /"Total net sales \(all servers\)"/);
  assert.doesNotMatch(csv, /"Cocktail food item quantity"/);
  assert.match(csv, /"Excluded cocktail sales"/);
  assert.match(csv, /"Actual host support tipout"/);
  assert.match(csv, /"Server take-home after support"/);
});

test('support rate defaults match the original Tea Service payout rules', () => {
  const state = demoState();
  assert.deepEqual(state.supportRateOverrides, {});
  assert.equal(standardSupportRate('busser', 1), '2');
  assert.equal(activeSupportRate(state, 'busser'), '2');
  assert.equal(activeSupportRate(state, 'runner'), '5');
  assert.equal(activeSupportRate(state, 'bartender'), '5');
  assert.equal(activeSupportRate(state, 'host'), '1');
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.busserPoolCents, 3600);
  assert.equal(result.totals.runnerPoolCents, 5860);
  assert.equal(result.totals.bartenderPoolCents, 1475);
  assert.equal(result.totals.hostPoolCents, 1800);
});

test('busser count plus one sets the initial percentage, but custom 6% and 7% recompute live', () => {
  const state = demoState();
  const netSalesCents = calculateSettlement(state).totals.salesCents;
  assert.equal(netSalesCents, 180000);
  assert.equal(activeSupportRate(state, 'busser'), '2');
  state.supportRateOverrides.busser = '6';
  const six = calculateSettlement(state);
  assert.deepEqual(six.errors, []);
  assert.equal(six.totals.busserPoolCents, 10800);
  assert.equal(six.totals.serverPoolCents, six.totals.tipsCents - six.totals.supportCents);
  state.supportRateOverrides.busser = '7';
  const seven = calculateSettlement(state);
  assert.deepEqual(seven.errors, []);
  assert.equal(seven.totals.busserPoolCents, 12600);
  assert.equal(seven.totals.busserPoolCents - six.totals.busserPoolCents, 1800);

  delete state.supportRateOverrides.busser;
  state.support.push(newSupport('busser', 'B2'), newSupport('busser', 'B3'),
    newSupport('busser', 'B4'), newSupport('busser', 'B5'));
  assert.equal(activeSupportRate(state, 'busser'), '6');
  assert.equal(calculateSettlement(state).totals.busserPoolCents, 10800);
});

test('editable runner, bar and host rates update settlement calculations and individual payout previews', () => {
  const state = demoState();
  state.supportRateOverrides.runner = '6.5';
  state.supportRateOverrides.bartender = '7';
  state.supportRateOverrides.host = '2.5';
  const changed = calculateSettlement(state);
  assert.deepEqual(changed.errors, []);
  assert.equal(changed.totals.runnerPoolCents, 54 * 90 + 1300);
  assert.equal(changed.totals.bartenderPoolCents, 2065);
  assert.equal(changed.totals.hostPoolCents, 4500);
  assert.equal(percentageTipoutCents(10000, supportRateBasisPoints('6.25')), 625);
  assert.equal(percentageTipoutCents(3, supportRateBasisPoints('5')), 0);
  assert.equal(changed.totals.serverPoolCents, changed.totals.tipsCents - changed.totals.supportCents);
  const csv = settlementCsv(state, changed);
  assert.match(csv, /"runner tipout rate","","","","6.5%"/);
  assert.match(csv, /"bartender tipout rate","","","","7%"/);
});

test('invalid or out-of-range support percentages block settlement without silently applying them', () => {
  const state = demoState();
  state.supportRateOverrides.busser = '6z';
  let result = calculateSettlement(state);
  assert.ok(result.errors.some(error => error.includes('busser tipout percentage')));
  state.supportRateOverrides.busser = '101';
  result = calculateSettlement(state);
  assert.ok(result.errors.some(error => error.includes('busser tipout percentage')));
  assert.throws(() => supportRateBasisPoints('6.333'));
  assert.equal(supportRateBasisPoints('0'), 0);
  assert.equal(supportRateBasisPoints('100'), 10000);
});

test('older v4 saved settlements preserve payouts and gain dynamic default rates without losing data', () => {
  const state = demoState();
  const baseline = calculateSettlement(state);
  const { supportRateOverrides, ...legacy } = state;
  const migrated = normalizeState({ ...legacy, version: 4 });
  assert.ok(migrated);
  assert.equal(migrated.version, 6);
  assert.deepEqual(migrated.supportRateOverrides, {});
  assert.equal(migrated.servers.length, state.servers.length);
  assert.equal(migrated.signatureTotalSales, state.signatureTotalSales);
  assert.equal(migrated.servers[0].excludedSales.kir, '13.00');
  assert.equal(calculateSettlement(migrated).totals.supportCents, baseline.totals.supportCents);
});

test('custom support percentages are preserved in a saved current-version report', () => {
  const state = demoState();
  state.supportRateOverrides.busser = '7';
  state.supportRateOverrides.runner = '6.25';
  const normalized = normalizeState(state);
  assert.ok(normalized);
  assert.deepEqual(normalized.supportRateOverrides, { busser: '7', runner: '6.25' });
  assert.equal(calculateSettlement(normalized).totals.busserPoolCents, 12600);
});

test('direct settlement: two donors pay a receiver without any relay', () => {
  const transfers = chainTransfers([
    { id: 'Server 1', balance: -14663 },
    { id: 'Server 2', balance: 7457 },
    { id: 'Server 3', balance: 7206 },
  ]);
  assert.deepEqual(transfers, [
    { fromId: 'Server 2', toId: 'Server 1', cents: 7457 },
    { fromId: 'Server 3', toId: 'Server 1', cents: 7206 },
  ]);
  assert.equal(transfers.reduce((sum, item) => sum + item.cents, 0), 14663);
});

test('settlement transfers reconcile with no server relaying payments', () => {
  let seed = 4173;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (let k = 0; k < 500; k++) {
    const state = demoState();
    state.servers.forEach(server => { server.reportedTips = (50 + Math.floor(rng() * 200)).toFixed(2); });
    const result = calculateSettlement(state);
    assert.deepEqual(result.errors, []);
    for (const server of result.servers) {
      const incoming = result.transfers.filter(t => t.toId === server.id);
      const outgoing = result.transfers.filter(t => t.fromId === server.id);
      assert.ok(!(incoming.length && outgoing.length), `Server relayed payment: ${server.name}`);
      assert.equal(
        server.reportedCents - server.supportPaidCents
        + total(incoming.map(t => t.cents)) - total(outgoing.map(t => t.cents)),
        server.targetCents
      );
    }
  }
});

test('signature runner tipout is quantity based for standard and upgraded items', () => {
  const state = demoState();
  state.servers[0].signatureUpgradeQty = '3';
  state.servers[1].signatureUpgradeQty = '1';
  const r = calculateSettlement(state);
  assert.deepEqual(r.errors, []);
  assert.equal(r.totals.signatureQty, 58);
  assert.equal(r.totals.signatureStandardQty, 54);
  assert.equal(r.totals.signatureUpgradeQty, 4);
  assert.equal(r.totals.runnerPoolCents, 58 * 90 + 1000);
  state.signaturePrice = '99.00';
  state.signatureUpgradePrice = '150.00';
  assert.equal(calculateSettlement(state).totals.runnerPoolCents, r.totals.runnerPoolCents);
});

test('upgraded quantity is independent of standard quantity and contributes to the runner pool', () => {
  const state = demoState();
  state.servers[0].signatureQty = '3';
  state.servers[0].signatureUpgradeQty = '5';
  state.servers[0].caviarQty = '2';
  for (const server of state.servers.slice(1)) {
    server.signatureQty = '0';
    server.signatureUpgradeQty = '0';
  }
  const legacy = calculateSettlement(state);
  assert.deepEqual(legacy.errors, []);
  assert.equal(legacy.totals.signatureQty, 8);
  assert.equal(legacy.totals.signatureStandardQty, 3);
  assert.equal(legacy.totals.signatureUpgradeQty, 5);
  assert.equal(legacy.totals.runnerTeaPoolCents, 900);
  state.runnerPoolsV2 = true;
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.runnerTeaQty, 10);
  assert.equal(result.totals.runnerTeaPoolCents, 900);
  assert.equal(runnerTipPreview('3', '60.00', '5', '2', '5').signatureCents, 900);
  assert.match(settlementCsv(state,result), /"Signature tea runner tipout","","9.00","10"/);
  assert.equal(result.totals.supportCents + result.totals.serverPoolCents, result.totals.tipsCents);
  state.servers[0].signatureQty = '0';
  assert.deepEqual(calculateSettlement(state).errors, []);
  assert.equal(calculateSettlement(state).totals.signatureQty, 5);
  for (const invalid of ['-1', '1.5']) {
    state.servers[0].signatureUpgradeQty = invalid;
    assert.ok(calculateSettlement(state).errors.some(e => e.includes('upgraded signature quantity') && e.includes('whole number')));
  }
});

test('migrating saved v5 service preserves archived sales without guessing prices or upgrades', () => {
  const state = demoState();
  const { signaturePrice, signatureUpgradePrice, ...prior } = state;
  const v5 = {
    ...prior,
    version: 5,
    signatureTotalSales: '1080.00',
    servers: prior.servers.map(({ signatureUpgradeQty, ...server }) => server),
  };
  const migrated = normalizeState(v5);
  assert.ok(migrated);
  assert.equal(migrated.version, 6);
  assert.equal(migrated.signatureTotalSales, '1080.00');
  assert.equal(migrated.signaturePrice, '');
  assert.equal(migrated.signatureUpgradePrice, '');
  assert.ok(migrated.servers.every(server => server.signatureUpgradeQty === ''));
  const calculation = calculateSettlement(migrated);
  assert.deepEqual(calculation.errors, []);
  assert.equal(calculation.totals.runnerPoolCents, calculateSettlement(state).totals.runnerPoolCents);
});

test('daily totals export quantities and the runner amount without signature prices or sales', () => {
  const state = demoState();
  state.servers[0].signatureUpgradeQty = '2';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const csv = settlementCsv(state, result);
  assert.match(csv, /"Signature tea quantity"/);
  assert.match(csv, /"Standard signature item quantity"/);
  assert.match(csv, /"Upgraded signature item quantity"/);
  assert.match(csv, /"Signature tea runner tipout"/);
  assert.doesNotMatch(csv, /"Signature tea sales"/);
  assert.doesNotMatch(csv, /"Standard signature item sales"/);
  assert.match(csv, /"0.90 per item"/);
});

test('new services require no signature price to settle', () => {
  const state = demoState();
  delete state.signaturePrice;
  delete state.signatureUpgradePrice;
  assert.deepEqual(calculateSettlement(state).errors, []);
  assert.ok(normalizeState(state));
});

test('unused legacy cocktail food quantities do not affect settlement or migrated v6 data', () => {
  const state = demoState();
  state.servers[0].cocktailFoodQty = 'not a number';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.foodCents, 20000);
  assert.equal(result.totals.runnerPoolCents, 5860);
  assert.equal(normalizeState(state)?.date, state.date);
  const csv = settlementCsv(state, result);
  assert.match(csv, /"Total net sales \(all servers\)","","1800\.00"/);
  assert.doesNotMatch(csv, /not a number/);
});

 test('block support payouts that require a third surplus or an indirect server transfer', () => {
  const state = demoState();
  state.servers.forEach(s => { s.reportedTips = '100.00'; });
  state.support.forEach(e => { e.override = '0'; });
  state.support[0].override = '60.00';
  const r = calculateSettlement(state);
  assert.ok(r.errors.some(error=>error.includes('No valid settlement found')));
  assert.deepEqual(r.assignments, []);
  assert.deepEqual(r.transfers, []);
});

test('checkout report excludes incoming transfers and preserves settlement take-home', () => {
  const examples = [
    { reportedCents: 40000, supportPaidCents: 5000, transferOutCents: 0, transferInCents: 0 },
    { reportedCents: 45000, supportPaidCents: 5000, transferOutCents: 5000, transferInCents: 0 },
    { reportedCents: 30000, supportPaidCents: 0, transferOutCents: 0, transferInCents: 5000 },
  ];
  assert.deepEqual(examples.map(s => checkoutTotals(s).outgoingCents), [5000, 10000, 0]);
  assert.deepEqual(examples.map(s => checkoutTotals(s).reportTakeHomeCents), [35000, 35000, 30000]);
  const state = demoState();
  for (const override of ['', '27.13']) {
    state.support[0].override = override;
    const result = calculateSettlement(state);
    assert.deepEqual(result.errors, []);
    for (const server of result.servers) {
      const checkout = checkoutTotals(server);
      assert.equal(checkout.reportTakeHomeCents + server.transferInCents, server.takeHomeCents);
    }
    const csv = settlementCsv(state, result);
    assert.match(csv, /"Total support tipouts"/);
    assert.match(csv, /"Total outgoing tipouts"/);
    assert.match(csv, /"Report take-home \(excludes incoming\)"/);
  }
});

test('same-name employees are flagged without blocking settlement or combining distinct recipients', async () => {
  const { duplicateEmployeeGroups, duplicateDisplayNames } = await import('../src/lib/employee-names.ts');
  const state = demoState();
  const baseline = calculateSettlement(state);
  state.servers[0].name = 'Alex';
  state.servers[1].name = ' alex ';
  const runners = state.support.filter(person => person.role === 'runner');
  runners[0].name = 'Alex';
  runners[1].name = 'ALEX';
  assert.equal(duplicateEmployeeGroups(state)[0].length, 4);
  assert.equal(duplicateDisplayNames(state).size, 4);
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.totals, baseline.totals);
  assert.deepEqual(result.servers.map(person => person.id), baseline.servers.map(person => person.id));
  assert.deepEqual(result.employees.map(person => [person.id, person.actualCents]), baseline.employees.map(person => [person.id, person.actualCents]));
  assert.equal(result.servers[0].name, 'Alex (entry 1)');
  assert.equal(result.employees.find(person => person.id === runners[0].id).name, 'Alex (entry 3)');
  assert.equal(runners[0].name, 'Alex');
  for (const person of result.employees) {
    assert.equal(result.assignments.filter(payment => payment.employeeId === person.id).reduce((sum, payment) => sum + payment.cents, 0), person.actualCents);
  }
  assert.equal(duplicateEmployeeGroups({servers: [{id:'a',name:''},{id:'b',name:'  '}],support:[]}).length, 0);
});

test('receipt transfers show only real outgoing and incoming payments for the selected server', () => {
  const transfers = [
    {fromId:'a',toId:'b',cents:1200},
    {fromId:'c',toId:'b',cents:0},
    {fromId:'c',toId:'d',cents:250},
    {fromId:'a',toId:'e',cents:500},
  ];
  assert.deepEqual(serverTransferDetails(transfers,'a'),{outgoing:[transfers[0],transfers[3]],incoming:[]});
  assert.deepEqual(serverTransferDetails(transfers,'b'),{outgoing:[],incoming:[transfers[0]]});
  assert.deepEqual(serverTransferDetails(transfers,'missing'),{outgoing:[],incoming:[]});
  assert.equal(transfers.length,4);
});


test('settlement exposes validated individual net sales from the POS report', () => {
  const state = demoState();
  state.servers[0].netSales = '1234.56';
  state.servers[1].netSales = '789.01';
  state.servers[2].netSales = '0';
  const result = calculateSettlement(state);
  assert.deepEqual(result.servers.map(s => s.salesCents), [123456,78901,0]);
  assert.equal(result.servers.reduce((sum,s)=>sum+s.salesCents,0),result.totals.salesCents);
});
