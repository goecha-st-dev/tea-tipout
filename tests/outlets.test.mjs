import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/lib/defaults.ts';
import { addOutlet, carryOutlets, outletCatalog, outletKey, selectOutlet } from '../src/lib/outlets.ts';
import { normalizeState, settlementCsv } from '../src/lib/storage.ts';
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

test('legacy outlet snapshots remain unchanged, and CSV records a stable outlet key', () => {
  const legacy = demoState();
  delete legacy.bartenderOutlets;
  const bar = legacy.support.find(person => person.role === 'bartender');
  bar.outlet = 'ship TAVERN';
  const restored = normalizeState(legacy);
  assert.equal(restored.support.find(person => person.id === bar.id).outlet, 'ship TAVERN');
  assert.equal(outletKey(bar.outlet), outletKey('Ship Tavern'));
  const result = calculateSettlement(restored);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.totals, calculateSettlement(legacy).totals);
  const csv = settlementCsv(restored, result);
  assert.match(csv, /"Outlet","Outlet key"/);
  assert.match(csv, /"Actual bartender payout","Tavern AM",[^\n]*"ship TAVERN","ship tavern"/);
});
