import test from 'node:test';
import assert from 'node:assert/strict';
import { newServer } from '../src/lib/defaults.ts';
import { clearServerReport } from '../src/lib/service-updates.ts';
import { createDraftUndo, draftUndoReducer } from '../src/lib/draft-undo.ts';
import { demoState } from './fixtures.mjs';

test('clear one report including legacy amounts and exclusions while preserving roster identity', () => {
  const state = demoState();
  const server = state.servers[0];
  server.caviarQty = '2';
  server.signatureUpgradeQty = '3';
  server.excludedQuantities = { kir: '2' };
  const before = structuredClone(state);
  const next = clearServerReport(state, server.id);
  assert.deepEqual(next.servers[0], newServer(server.name, server.id));
  assert.deepEqual(next.servers.slice(1), state.servers.slice(1));
  assert.equal(next.support, state.support);
  assert.equal(next.drinks, state.drinks);
  assert.deepEqual(state, before);
  assert.equal(clearServerReport(state, 'missing'), state);
});

test('clearing a report is one undoable edit', () => {
  const state = demoState();
  const draft = createDraftUndo(state);
  const cleared = draftUndoReducer(draft, {type:'edit', update: current => clearServerReport(current, state.servers[0].id)});
  assert.equal(cleared.past.length, 1);
  assert.equal(cleared.present.servers[0].reportedTips, '');
  assert.deepEqual(draftUndoReducer(cleared, {type:'undo'}).present, state);
});
