import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newSupport, newMiscTipout, ROLE_ORDER } from '../src/lib/defaults.ts';
import { withRoleAttendance } from '../src/lib/attendance.ts';
import { addSupportEmployee } from '../src/lib/service-updates.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { settlementDetailLines } from '../src/lib/settlement-report.ts';
import { demoState } from './fixtures.mjs';

test('new service starts empty, absent roles do not force payouts, and adding enables a role', () => {
  const empty = newServiceState('2026-11-30');
  assert.deepEqual(ROLE_ORDER, ['busser','host','bartender','runner']);
  assert.equal(empty.support.length, 0);
  let state = {...empty, servers: demoState().servers};
  assert.deepEqual(calculateSettlement(state).errors, []);
  assert.equal(calculateSettlement(state).totals.supportCents, 0);
  state = addSupportEmployee(state, newSupport('host','Host A'));
  assert.equal(state.absentRoles.includes('host'), false);
  assert.equal(calculateSettlement(state).totals.supportCents, 1800);
  state = withRoleAttendance(state, 'host', false);
  assert.equal(calculateSettlement(state).totals.supportCents, 0);
});
test('misc fixed, percentage and quantity payouts reconcile and survive secure JSON roundtrip', () => {
  const state = demoState();
  const baseline = calculateSettlement(state);
  state.miscTipouts = [
    {...newMiscTipout(), name:'Extra A', amount:'10.00'},
    {...newMiscTipout(), name:'Extra B', mode:'percentage', percentage:'1'},
    {...newMiscTipout(), name:'Extra C', mode:'quantity', quantity:'3', unitAmount:'2.50'},
  ];
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.supportCents, baseline.totals.supportCents + 3550);
  assert.equal(result.totals.serverPoolCents, baseline.totals.serverPoolCents - 3550);
  for(const item of state.miscTipouts) assert.ok(result.assignments.some(payment => payment.employeeId === item.id));
  assert.deepEqual(parseBackup(JSON.stringify(outletBackup(state,[]))).result.totals, result.totals);
  assert.match(settlementCsv(state,result), /Actual miscellaneous payout/);
  assert.ok(settlementDetailLines(state,result).some(line => line.includes('Miscellaneous · Extra A')));
  state.miscTipouts[0].id = state.servers[0].id;
  assert.throws(() => parseBackup(JSON.stringify(outletBackup(state,[]))), /repeated record IDs/);
});

test('optional misc descriptions survive secure backups and detailed exports without changing amounts', () => {
  const state = demoState();
  const item = {...newMiscTipout(), name:'Extra A', amount:'10.00'};
  state.miscTipouts = [item];
  delete item.description;
  const legacy = parseBackup(JSON.stringify(outletBackup(state,[])));
  assert.equal(legacy.state.miscTipouts[0].description, undefined);
  const baseline = calculateSettlement(state);
  item.description = '=1+1';
  const result = calculateSettlement(state);
  assert.deepEqual(result.totals, baseline.totals);
  const restored = parseBackup(JSON.stringify(outletBackup(state,[{id:'old',at:'2026-11-30',state}])));
  assert.equal(restored.state.miscTipouts[0].description, '=1+1');
  assert.equal(restored.history[0].state.miscTipouts[0].description, '=1+1');
  const csv = settlementCsv(state,result);
  assert.ok(csv.includes('"Description"'));
  assert.ok(csv.includes('"\'=1+1"'));
  assert.ok(settlementDetailLines(state,result).includes('  Description: =1+1'));
  item.description = 'x'.repeat(201);
  assert.throws(() => parseBackup(JSON.stringify(outletBackup(state,[]))));
  item.description = 123;
  assert.throws(() => parseBackup(JSON.stringify(outletBackup(state,[]))));
});
