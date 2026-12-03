import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/lib/defaults.ts';
import { addOutlet, carryOutlets, canonicalOutlet, outletBackup, outletCatalog, outletKey, selectOutlet } from '../src/lib/outlets.ts';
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

test('known legacy aliases normalize without changing payouts, and CSV records a stable outlet key', () => {
  const legacy = demoState();
  delete legacy.bartenderOutlets;
  const bar = legacy.support.find(person => person.role === 'bartender');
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
