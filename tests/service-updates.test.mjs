import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/lib/defaults.ts';
import { resetSupportRates, withSupportRate, withoutSupportRate, updateSupportEmployee, withKeepEqual, withSplitByHours, addSupportEmployee, displayedSupportRate, applySupportRates, employeePayoutRate, withRunnerTeaOnly, withRunnerTeaHours, runnerTeaByHours } from '../src/lib/service-updates.ts';
import { newSupport } from '../src/lib/defaults.ts';
import { normalizeState } from '../src/lib/storage.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { effectiveSupportRate } from '../src/lib/analytics.ts';
import { activeSupportRate } from '../src/lib/support-rates.ts';
import { moneyFromDigits } from '../src/lib/money.ts';
import { demoState } from './fixtures.mjs';

test('changing a service support rate does not mutate original data', () => {
  const original = initialState('2026-12-02');
  const updated = withSupportRate(original, 'busser', '4.5');
  assert.equal(original.supportRateOverrides.busser, undefined);
  assert.equal(updated.supportRateOverrides.busser, '4.5');
  assert.equal(updated.servers, original.servers);
  assert.equal(updated.support, original.support);
});

test('resetting one support role keeps other overrides and the original unchanged', () => {
  const original = withSupportRate(withSupportRate(initialState('2026-12-02'), 'runner', '5'), 'busser', '4');
  const updated = withoutSupportRate(original, 'busser');
  assert.equal(updated.supportRateOverrides.busser, undefined);
  assert.equal(updated.supportRateOverrides.runner, '5');
  assert.equal(original.supportRateOverrides.busser, '4');
});

test('Keep payouts equal is scoped to each role and changes both manual overrides', () => {
  const original = demoState();
  const runners = original.support.filter(person => person.role === 'runner');
  const bartender = original.support.find(person => person.role === 'bartender');
  const equal = withKeepEqual(original, 'runner', true);
  const changed = updateSupportEmployee(equal, runners[0].id, { override: '11.22' });
  assert.equal(equal.supportKeepEqual.runner, true);
  assert.ok(changed.support.filter(person => person.role === 'runner').every(person => person.override === '11.22'));
  assert.equal(changed.support.find(person => person.id === bartender.id).override, '');
  assert.ok(original.support.every(person => person.override === ''));
  const result = calculateSettlement(changed);
  assert.deepEqual(result.errors, []);
  assert.equal(result.employees.filter(person => person.role === 'runner').reduce((sum, person) => sum + person.actualCents, 0), 2244);
});

test('switching keep equal off preserves independent edits; blank clears both when on', () => {
  const original = demoState();
  const runners = original.support.filter(person => person.role === 'runner');
  const equal = updateSupportEmployee(withKeepEqual(original, 'runner', true), runners[0].id, { override: '4.50' });
  const cleared = updateSupportEmployee(equal, runners[1].id, { override: '' });
  assert.ok(cleared.support.filter(person => person.role === 'runner').every(person => person.override === ''));
  const independent = updateSupportEmployee(withKeepEqual(equal, 'runner', false), runners[0].id, { override: '9.20' });
  assert.equal(independent.support.find(person => person.id === runners[1].id).override, '4.50');
});

test('equal tips and hour weighting are mutually exclusive and new staff inherit shared override', () => {
  const original = demoState();
  const byHours = withSplitByHours(original, 'runner', true);
  const equal = withKeepEqual(byHours, 'runner', true);
  assert.equal(equal.supportSplitByHours.runner, false);
  const reweighted = withSplitByHours(equal, 'runner', true);
  assert.equal(reweighted.supportKeepEqual.runner, false);
  const runners = equal.support.filter(person => person.role === 'runner');
  const withManual = updateSupportEmployee(equal, runners[0].id, { override: '13.42' });
  const added = addSupportEmployee(withManual, newSupport('runner', 'Runner C'));
  assert.equal(added.support.at(-1).override, '13.42');
  assert.equal(withManual.support.length + 1, added.support.length);
});

test('saved v6 data without equal booleans imports safely with disabled defaults', () => {
  const original = demoState();
  delete original.supportKeepEqual;
  original.servers.forEach(server => delete server.caviarQty);
  const restored = normalizeState(original);
  assert.ok(restored);
  assert.equal(restored.supportKeepEqual.runner, false);
  assert.equal(restored.supportKeepEqual.bartender, false);
  assert.ok(restored.servers.every(server => server.caviarQty === ''));
  const kept = normalizeState(withKeepEqual(restored, 'bartender', true));
  assert.equal(kept.supportKeepEqual.bartender, true);
});

test('effective percentage changes as matching manual payouts change', () => {
  const state = demoState();
  const runners = state.support.filter(person => person.role === 'runner');
  const changed = updateSupportEmployee(withKeepEqual(state, 'runner', true), runners[0].id, { override: '31.20' });
  const result = calculateSettlement(changed);
  assert.deepEqual(result.errors, []);
  const actualRunner = result.employees.filter(person => person.role === 'runner')
    .reduce((sum, person) => sum + person.actualCents, 0);
  assert.equal(actualRunner, 6240);
  assert.equal(effectiveSupportRate('runner', actualRunner, result.totals.foodCents, result.totals.signatureQty), '6.90%');
  assert.equal(effectiveSupportRate('bartender', 500, 0), '—');
  assert.equal(effectiveSupportRate('host', 0, 0), '0.0%');
});

test('editing an individual manual payout updates settlement, live role percent and server take-home', () => {
  const beforeState = demoState();
  const before = calculateSettlement(beforeState);
  const bartender = beforeState.support.find(person => person.role === 'bartender');
  assert.ok(bartender);

  // Fixed-decimal mobile entry: pressing 1, 2, 3, 4 enters $12.34.
  const amount = moneyFromDigits('1234');
  assert.equal(amount, '12.34');
  const editedState = updateSupportEmployee(beforeState, bartender.id, { override: amount });
  const after = calculateSettlement(editedState);
  assert.deepEqual(after.errors, []);
  const oldEmployee = before.employees.find(person => person.id === bartender.id);
  const newEmployee = after.employees.find(person => person.id === bartender.id);
  assert.ok(oldEmployee && newEmployee);
  assert.equal(newEmployee.actualCents, 1234);
  assert.equal(editedState.support.find(person => person.id === bartender.id).override, '12.34');

  const beforeRole = before.employees.filter(person => person.role === 'bartender')
    .reduce((total, person) => total + person.actualCents, 0);
  const afterRole = after.employees.filter(person => person.role === 'bartender')
    .reduce((total, person) => total + person.actualCents, 0);
  const beforeEffective = effectiveSupportRate('bartender', beforeRole, before.totals.eligibleLiquorCents);
  const afterEffective = effectiveSupportRate('bartender', afterRole, after.totals.eligibleLiquorCents);
  assert.notEqual(beforeEffective, afterEffective, 'Actual tipout percent must update with the manual payout');
  assert.equal(after.totals.supportCents - before.totals.supportCents, 1234 - oldEmployee.actualCents);
  assert.equal(after.totals.serverPoolCents - before.totals.serverPoolCents, oldEmployee.actualCents - 1234);
  assert.equal(after.servers.reduce((sum, s) => sum + s.takeHomeCents, 0), after.totals.serverPoolCents);

  // The configured 5% is the starting formula for staff without manual overrides.
  // Updating it instead would unexpectedly change those other staff's payouts.
  assert.equal(activeSupportRate(editedState, 'bartender'), '5');
  const otherBartender = beforeState.support.find(person =>
    person.role === 'bartender' && person.id !== bartender.id
  );
  assert.equal(
    after.employees.find(person => person.id === otherBartender.id)?.actualCents,
    before.employees.find(person => person.id === otherBartender.id)?.actualCents,
  );
  assert.equal(beforeState.support.find(person => person.id === bartender.id).override, '');
});

test('manual payout clearing restores calculated role payout and effective percentage', () => {
  const state = demoState();
  const runner = state.support.find(person => person.role === 'runner');
  assert.ok(runner);
  const original = calculateSettlement(state);
  const edited = updateSupportEmployee(state, runner.id, { override: '10.00' });
  assert.deepEqual(calculateSettlement(edited).errors, []);
  const restored = updateSupportEmployee(edited, runner.id, { override: '' });
  assert.deepEqual(calculateSettlement(restored).errors, []);
  assert.equal(
    calculateSettlement(restored).totals.supportCents,
    original.totals.supportCents,
  );
});

test('checking equal pay immediately synchronizes existing manual payouts', () => {
  const state = demoState();
  const runners = state.support.filter(person => person.role === 'runner');
  const first = updateSupportEmployee(state, runners[0].id, { override: '15.00' });
  const second = updateSupportEmployee(first, runners[1].id, { override: '20.00' });
  const equal = withKeepEqual(second, 'runner', true);
  assert.deepEqual(equal.support.filter(person => person.role === 'runner').map(person => person.override), ['15.00', '15.00']);
  assert.deepEqual(calculateSettlement(equal).employees.filter(person => person.role === 'runner').map(person => person.actualCents), [1500, 1500]);
  const edited = updateSupportEmployee(equal, runners[1].id, { override: '18.00' });
  assert.deepEqual(calculateSettlement(edited).employees.filter(person => person.role === 'runner').map(person => person.actualCents), [1800, 1800]);
});

test('manual payouts drive the visible rate; editing or resetting the rate restores formula payouts', () => {
  const state = withKeepEqual(demoState(), 'runner', true);
  const runner = state.support.find(person => person.role === 'runner');
  const manual = updateSupportEmployee(state, runner.id, { override: '31.20' });
  const result = calculateSettlement(manual);
  const actual = result.employees.filter(person => person.role === 'runner').reduce((sum, person) => sum + person.actualCents, 0);
  const rate = effectiveSupportRate('runner', actual, result.totals.foodCents, result.totals.signatureQty);
  assert.equal(displayedSupportRate(manual, 'runner', '5', rate), '6.90');
  const changed = withSupportRate(manual, 'runner', '7');
  assert.ok(changed.support.filter(person => person.role === 'runner').every(person => person.override === ''));
  assert.equal(displayedSupportRate(changed, 'runner', '7', rate), '7');
  assert.equal(calculateSettlement(changed).employees.filter(person => person.role === 'runner').reduce((sum, person) => sum + person.actualCents, 0), 6260);
  const reset = withoutSupportRate(manual, 'runner');
  assert.equal(calculateSettlement(reset).employees.filter(person => person.role === 'runner').reduce((sum, person) => sum + person.actualCents, 0), 5860);
  assert.equal(manual.support.find(person => person.id === runner.id).override, '31.20');
});

test('employee payout percentages use actual amounts and net sales, with safe zero sales', () => {
  assert.equal(employeePayoutRate(2500, 100000), '2.50%');
  assert.equal(employeePayoutRate(3000, 100000), '3.00%');
  assert.equal(employeePayoutRate(0, 100000), '0.00%');
  assert.equal(employeePayoutRate(100, 0), '—');
});

test('applying rates in bulk is atomic and leaves untouched roles alone', () => {
  const original = demoState();
  const busser = original.support.find(person => person.role === 'busser');
  const host = original.support.find(person => person.role === 'host');
  const edited = updateSupportEmployee(updateSupportEmployee(original, busser.id, { override: '25.00' }), host.id, { override: '15.00' });
  const applied = applySupportRates(edited, { busser: '3', runner: '7' });
  assert.equal(applied.supportRateOverrides.busser, '3');
  assert.equal(applied.supportRateOverrides.runner, '7');
  assert.equal(applied.support.find(person => person.id === busser.id).override, '');
  assert.equal(applied.support.find(person => person.id === host.id).override, '15.00');
  assert.equal(calculateSettlement(applied).totals.busserPoolCents, 5400);
  assert.equal(applySupportRates(edited, { busser: '3', runner: 'invalid' }), edited);
});

test('shared role rate controls retain runner fixed tipout and independent host sales rate', () => {
  const state = demoState();
  state.support.push(newSupport('host', 'Host 2'));
  const base = calculateSettlement(state);
  assert.equal(base.totals.runnerPoolCents, 5860);
  assert.equal(base.totals.hostPoolCents, 1800);
  const changed = applySupportRates(state, { runner: '6', host: '2' });
  const result = calculateSettlement(changed);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.runnerPoolCents, 6060); // 54 x $0.90 + 6% of $200
  assert.deepEqual(result.employees.filter(p => p.role === 'runner').map(p => p.actualCents), [3030, 3030]);
  assert.equal(result.totals.hostPoolCents, 3600); // 2% of $1,800
  assert.deepEqual(result.employees.filter(p => p.role === 'host').map(p => p.actualCents), [1800, 1800]);
  assert.equal(result.totals.busserPoolCents, base.totals.busserPoolCents);
  assert.equal(result.totals.bartenderPoolCents, base.totals.bartenderPoolCents);
  assert.equal(effectiveSupportRate('runner', 6060, result.totals.foodCents, result.totals.signatureQty), '6.00%');
  assert.equal(effectiveSupportRate('host', 3600, result.totals.salesCents), '2.00%');
});

test('tea-only runner receives no cocktail food, and tea can be divided independently by hours', () => {
  let state = demoState();
  const runners = state.support.filter(person => person.role === 'runner');
  state = withRunnerTeaOnly(state, runners[0].id, true);
  let result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(p => p.role === 'runner').map(p => p.actualCents), [2430, 3430]);
  state = updateSupportEmployee(state, runners[0].id, { eligibleHours: '2' });
  state = updateSupportEmployee(state, runners[1].id, { eligibleHours: '6' });
  state = withRunnerTeaHours(state, true);
  result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(p => p.role === 'runner').map(p => p.actualCents), [1215, 4645]);
  assert.equal(result.totals.runnerPoolCents, 5860);
  assert.equal(state.supportSplitByHours.runner, false);
  assert.equal(withKeepEqual(state, 'runner', true), state);
  const restored = normalizeState(state);
  assert.ok(restored);
  assert.equal(runnerTeaByHours(restored), true);
  assert.equal(restored.support.find(p => p.id === runners[0].id).runnerTeaOnly, true);
  assert.deepEqual(calculateSettlement(restored).errors, []);
});

test('tea-only hourly split does not affect equal cocktail food shares for eligible runners', () => {
  let state = demoState();
  const runners = state.support.filter(person => person.role === 'runner');
  state = updateSupportEmployee(state, runners[0].id, { eligibleHours: '2' });
  state = updateSupportEmployee(state, runners[1].id, { eligibleHours: '6' });
  state = withRunnerTeaHours(state, true);
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(p => p.role === 'runner').map(p => p.actualCents), [1715, 4145]);
  const noFoodRecipient = withRunnerTeaOnly(withRunnerTeaOnly(state, runners[0].id, true), runners[1].id, true);
  assert.ok(calculateSettlement(noFoodRecipient).errors.some(error => error.includes('eligible cocktail food runner')));
  assert.deepEqual(calculateSettlement(applySupportRates(noFoodRecipient, { runner: '0' })).errors, []);
});

test('runner hours remain provisional until all eligible hours are entered and preserve the complete pool', () => {
  let state = demoState();
  const [am, pm] = state.support.filter(person => person.role === 'runner');
  state = withRunnerTeaOnly(state, am.id, true);
  state = updateSupportEmployee(state, am.id, { eligibleHours: '' });
  state = updateSupportEmployee(state, pm.id, { eligibleHours: '' });
  state = withRunnerTeaHours(state, true);
  let result = calculateSettlement(state);
  const payouts = () => result.employees.filter(person => person.role === 'runner').map(person => person.actualCents);
  assert.ok(result.errors.some(error => error.includes('eligible hours for signature tea')));
  assert.deepEqual(payouts(), [2430, 3430]);
  state = updateSupportEmployee(state, am.id, { eligibleHours: '4' });
  result = calculateSettlement(state);
  assert.ok(result.errors.some(error => error.includes('eligible hours for signature tea')));
  assert.deepEqual(payouts(), [2430, 3430]);
  state = updateSupportEmployee(state, pm.id, { eligibleHours: '8' });
  result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(payouts(), [1620, 4240]);
  assert.equal(result.totals.runnerPoolCents, 5860);
  state = updateSupportEmployee(state, am.id, { eligibleHours: '0' });
  result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(payouts(), [0, 5860]);
});

test('food hours never require hours from a tea-only runner', () => {
  let state = demoState();
  const [am, pm] = state.support.filter(person => person.role === 'runner');
  state = withRunnerTeaOnly(state, am.id, true);
  state = updateSupportEmployee(state, am.id, { eligibleHours: '' });
  state = updateSupportEmployee(state, pm.id, { eligibleHours: '8' });
  state = withSplitByHours(state, 'runner', true);
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.employees.filter(person => person.role === 'runner').map(person => person.actualCents), [2430, 3430]);
});

test('settings rate reset restores selected defaults without changing other payouts or original data', () => {
  const original = demoState();
  const host = original.support.find(person => person.role === 'host');
  const runner = original.support.find(person => person.role === 'runner');
  const applied = applySupportRates(original, { busser:'4.5', runner:'7.25', host:'2' });
  const manual = updateSupportEmployee(updateSupportEmployee(applied, host.id, { override:'15.00' }), runner.id, { override:'12.00' });
  const restored = resetSupportRates(manual, ['busser','runner']);
  assert.equal(activeSupportRate(restored, 'runner'), '5');
  assert.equal(restored.supportRateOverrides.busser, undefined);
  assert.equal(restored.supportRateOverrides.host, '2');
  assert.equal(restored.support.find(person => person.id === runner.id).override, '');
  assert.equal(restored.support.find(person => person.id === host.id).override, '15.00');
  assert.equal(manual.support.find(person => person.id === runner.id).override, '12.00');
  assert.equal(calculateSettlement(restored).totals.runnerPoolCents, 5860);
  assert.deepEqual(resetSupportRates(restored, ['busser','host','bartender','runner']).supportRateOverrides, {});
});
