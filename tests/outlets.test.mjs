import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/lib/defaults.ts';
import { addAndSelectOutlet, addOutlet, carryOutlets, canonicalOutlet, outletBackup, outletCatalog, outletKey, selectOutlet, removeOutlet, resetOutlets, restoreOutletBackup } from '../src/lib/outlets.ts';
import { normalizeState, settlementCsv } from '../src/lib/storage.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { demoState } from './fixtures.mjs';

test('outlet defaults, duplicate rejection, and catalog persistence between services', () => {
  const original = initialState();
  assert.deepEqual(outletCatalog(original), ['Ship Tavern', 'Churchill']);
  assert.equal(addOutlet(original, ' ship  TAVERN '), original);
  const configured = addOutlet(original, '  Lobby  Bar ');
  assert.deepEqual(outletCatalog(configured), ['Ship Tavern', 'Churchill', 'Lobby Bar']);
  const next = carryOutlets(configured, initialState());
  assert.deepEqual(outletCatalog(next), outletCatalog(configured));
  const bartender = next.support.find(person => person.role === 'bartender');
  assert.equal(selectOutlet(next, bartender.id, 'not configured'), next);
  const selected = selectOutlet(next, bartender.id, 'Lobby Bar');
  assert.equal(selected.support.find(person => person.id === bartender.id).outlet, 'Lobby Bar');
  assert.deepEqual(outletCatalog(normalizeState(selected)), outletCatalog(next));
});

test('known legacy aliases normalize without changing payouts, and CSV records a stable outlet key', () => {
  const legacy = demoState();
  delete legacy.bartenderOutlets;
  const bar = legacy.support.find(person => person.role === 'bartender');
  bar.name = 'Tavern AM'; // Simulate an actual historical record, not a new default.
  bar.outlet = 'ship TAVERN';
  const restored = normalizeState(legacy);
  assert.equal(restored.support.find(person => person.id === bar.id).outlet, 'Ship Tavern');
  assert.equal(bar.outlet, 'ship TAVERN');
  assert.equal(outletKey(bar.outlet), outletKey('Ship Tavern'));
  const result = calculateSettlement(restored);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.totals, calculateSettlement(legacy).totals);
  const csv = settlementCsv(restored, result);
  assert.match(csv, /"Outlet","Outlet key"/);
  assert.match(csv, /"Actual bartender payout","Tavern AM",[^\n]*"Ship Tavern","ship tavern"/);
});

test('outlet aliases resolve in selection, settings, history and JSON backups', () => {
  const state = demoState();
  const bars = state.support.filter(person => person.role === 'bartender');
  bars[0].outlet = 'tavern';
  bars[1].outlet = 'Church hill';
  assert.equal(canonicalOutlet(' TAVERN '), 'Ship Tavern');
  assert.equal(canonicalOutlet(' church  hill '), 'Churchill');
  assert.deepEqual(outletCatalog(state), ['Ship Tavern', 'Churchill']);
  assert.equal(addOutlet(state, 'Church hill'), state);
  assert.equal(selectOutlet(state, bars[0].id, 'tavern').support.find(person => person.id === bars[0].id).outlet, 'Ship Tavern');
  const backup = JSON.parse(JSON.stringify(outletBackup(state, [{ id: 'old', at: '2026-11-30', state }])));
  for (const record of [backup.state, backup.history[0].state]) {
    assert.deepEqual(record.support.filter(person => person.role === 'bartender').map(person => person.outlet), ['Ship Tavern', 'Churchill']);
  }
  assert.equal(bars[1].outlet, 'Church hill');
});

test('removing and resetting active outlets preserves snapshots, payouts and CSV', () => {
  const original = demoState();
  const bartender = original.support.find(person => person.role === 'bartender');
  const configured = selectOutlet(addOutlet(original, 'Lobby Bar'), bartender.id, 'Lobby Bar');
  const deleted = removeOutlet(configured, 'lobby bar');
  assert.deepEqual(outletCatalog(deleted), ['Ship Tavern', 'Churchill']);
  assert.equal(deleted.support.find(person => person.id === bartender.id).outlet, 'Lobby Bar');
  assert.deepEqual(calculateSettlement(deleted).totals, calculateSettlement(configured).totals);
  assert.match(settlementCsv(deleted, calculateSettlement(deleted)), /"Lobby Bar","lobby bar"/);
  const removedDefault = removeOutlet(deleted, 'Tavern');
  assert.deepEqual(outletCatalog(normalizeState(removedDefault)), ['Churchill']);
  const empty = removeOutlet(removedDefault, 'Church hill');
  assert.deepEqual(outletCatalog(carryOutlets(empty, initialState())), []);
  assert.deepEqual(outletCatalog(carryOutlets(empty, configured)), []);
  const reset = resetOutlets(empty);
  assert.deepEqual(outletCatalog(reset), ['Ship Tavern', 'Churchill']);
  assert.equal(reset.support.find(person => person.id === bartender.id).outlet, 'Lobby Bar');
});
test('managed catalog survives secure backup restore, even if empty; old history cannot resurrect removed choices', () => {
  const state = demoState();
  const removed = removeOutlet(removeOutlet(state, 'Ship Tavern'), 'Churchill');
  const restored = parseBackup(JSON.stringify(outletBackup(removed, [{ id:'old', at:'2026-11-30', state }])));
  assert.equal(restored.state.bartenderOutletsManaged, true);
  assert.deepEqual(outletCatalog(restored.state), []);
  assert.deepEqual(outletCatalog(restoreOutletBackup(state, restored.state)), []);
  assert.deepEqual(outletCatalog(carryOutlets(restored.state, restored.history[0].state)), []);
  assert.deepEqual(outletCatalog(restoreOutletBackup(restored.state, state)), []);
  assert.equal(restored.state.support.find(person => person.role === 'bartender').outlet, 'Ship Tavern');
  assert.deepEqual(outletCatalog(addOutlet(restored.state, 'Tavern')), ['Ship Tavern']);
  const malformed = {...removed, bartenderOutletsManaged:'true'};
  assert.equal(normalizeState(malformed), null);
});

test('direct outlet creation assigns bartender, preserves payouts and carries catalog into backups and new services', () => {
  const state = demoState();
  const bar = state.support.find(person => person.role === 'bartender');
  const baseline = calculateSettlement(state);
  const next = addAndSelectOutlet(state, bar.id, '  Lobby   Bar ');
  assert.deepEqual(outletCatalog(next), ['Ship Tavern','Churchill','Lobby Bar']);
  assert.equal(next.support.find(person => person.id === bar.id).outlet, 'Lobby Bar');
  assert.deepEqual(calculateSettlement(next).totals, baseline.totals);
  const reused = addAndSelectOutlet(next, bar.id, 'lobby bar');
  assert.deepEqual(outletCatalog(reused), outletCatalog(next));
  assert.equal(reused.support.find(person => person.id === bar.id).outlet, 'Lobby Bar');
  const banquet = addAndSelectOutlet(reused, bar.id, 'BQT Bar');
  assert.ok(outletCatalog(carryOutlets(banquet, initialState())).includes('BQT Bar'));
  const restored = parseBackup(JSON.stringify(outletBackup(banquet, [])));
  assert.equal(restored.state.support.find(person => person.id === bar.id).outlet, 'BQT Bar');
  assert.deepEqual(outletCatalog(restored.state), outletCatalog(banquet));
  for (const invalid of ['', '   ', 'x'.repeat(81), 'Lobby\nBar']) assert.equal(addAndSelectOutlet(banquet, bar.id, invalid), banquet);
  assert.equal(addAndSelectOutlet(banquet, 'unknown', 'New Bar'), banquet);
  assert.equal(addAndSelectOutlet(banquet, state.support.find(person => person.role === 'busser').id, 'New Bar'), banquet);
});

test('legacy default bartender labels are generic and live outlet choices remain independent', () => {
  const state = initialState();
  const bars = state.support.filter(person => person.role === 'bartender');
  assert.deepEqual(bars.map(person => person.name), ['Bartender 1','Bartender 2']);
  const next = addAndSelectOutlet(state, bars[0].id, 'Lobby Bar');
  assert.equal(next.support.find(person => person.id === bars[0].id).name, 'Bartender 1');
  assert.equal(next.support.find(person => person.id === bars[0].id).outlet, 'Lobby Bar');
});
