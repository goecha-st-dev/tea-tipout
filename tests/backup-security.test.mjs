import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup, importPreview, replaceBackupStorage } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { demoState } from './fixtures.mjs';

const source = (state = demoState(), history = []) => JSON.stringify(outletBackup(state, history));
test('legacy-compatible JSON preview recalculates and preserves same-name employee IDs', () => {
  const state = demoState();
  state.servers[1].name = state.servers[0].name;
  const backup = parseBackup(source(state));
  assert.deepEqual(backup.result.errors, []);
  assert.deepEqual(backup.result.totals, calculateSettlement(state).totals);
  assert.match(importPreview(backup, 3), /Replaces 3 saved services with 0/);
  assert.match(importPreview(backup, 3), /\$1,800.00/);
});
test('rejects dangerous keys, oversized fields, excessive depth, invalid dates and duplicate IDs', () => {
  const state = demoState();
  assert.throws(() => parseBackup(source().replace('"version":6','"__proto__":{},"version":6')), /unsupported field/);
  assert.throws(() => parseBackup(source().replace('"version":6','"constructor":{},"version":6')), /unsupported field/);
  state.servers[1].id = state.servers[0].id;
  assert.throws(() => parseBackup(source(state)), /repeated record IDs/);
  const invalid = demoState(); invalid.date = '2026-02-30';
  assert.throws(() => parseBackup(source(invalid)), /invalid service date/);
  invalid.date = '2026-11-30'; invalid.servers[0].name = 'x'.repeat(1025);
  assert.throws(() => parseBackup(source(invalid)), /oversized field/);
  const deep = JSON.parse(source()); deep.extra = JSON.parse('['.repeat(15)+'0'+']'.repeat(15));
  assert.throws(() => parseBackup(JSON.stringify(deep)), /structural limits/);
});
test('unknown imported fields are dropped and incomplete drafts can be reviewed', () => {
  const state = demoState(); state.servers[0].reportedTips = '';
  const raw = JSON.parse(source(state)); raw.state.extra = 'not a service field';
  raw.state.servers[0].extra = 'not a server field';
  const result = parseBackup(JSON.stringify(raw));
  assert.equal(result.state.extra, undefined);
  assert.equal(result.state.servers[0].extra, undefined);
  assert.ok(result.result.errors.length > 0);
  assert.match(importPreview(result, 0), /Draft requires review/);
});
test('failed history write restores original draft and reports failure', () => {
  const map = new Map([['draft','original'],['history','old history']]);
  const store = { getItem: k => map.get(k) ?? null, setItem: (k,v) => {
    if (k === 'history') throw Error('quota'); map.set(k,v);
  }, removeItem: k => map.delete(k) };
  assert.equal(replaceBackupStorage(store, {draft:'draft',history:'history'}, demoState(), []), 'failed');
  assert.equal(map.get('draft'), 'original');
  assert.equal(map.get('history'), 'old history');
});
test('CSV neutralizes spreadsheet formulas in employee names', () => {
  const state = demoState();
  state.servers[0].name = '＝1+1';
  state.servers[1].name = '=1+1';
  const csv = settlementCsv(state, calculateSettlement(state));
  assert.ok(csv.includes('"\'＝1+1"'));
  assert.ok(csv.includes('"\'=1+1"'));
});
