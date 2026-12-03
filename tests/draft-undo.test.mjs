import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraftUndo, draftUndoReducer, UNDO_LIMIT } from '../src/lib/draft-undo.ts';
import { removeRosterSupport } from '../src/lib/attendance.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { updateSupportEmployee, applySupportRates } from '../src/lib/service-updates.ts';
import { demoState } from './fixtures.mjs';
import { newServiceState } from '../src/lib/defaults.ts';

test('undo restores a deleted bartender, their payout, outlet, hours and attendance', () => {
  const state = demoState();
  const bartender = state.support.find(person => person.role === 'bartender');
  const original = updateSupportEmployee(state, bartender.id, { override:'15.00', eligibleHours:'4.5' });
  const before = calculateSettlement(original);
  const deleted = draftUndoReducer(createDraftUndo(original), {
    type:'edit', update: current => removeRosterSupport(current, bartender.id),
  });
  assert.ok(!deleted.present.support.some(person => person.id === bartender.id));
  const restored = draftUndoReducer(deleted, {type:'undo'});
  assert.deepEqual(restored.present, original);
  assert.deepEqual(calculateSettlement(restored.present), before);
  assert.equal(restored.past.length, 0);
  assert.equal(draftUndoReducer(restored, {type:'undo'}), restored);
});

test('undo walks back successive edits and restores prior manual rates', () => {
  const state = demoState();
  const recipient = state.support[0];
  const edited = draftUndoReducer(createDraftUndo(state), {type:'edit',update: current => updateSupportEmployee(current, recipient.id,{override:'10.00'})});
  const rates = draftUndoReducer(edited,{type:'edit',update: current => applySupportRates(current,{busser:'4.5'})});
  const one = draftUndoReducer(rates,{type:'undo'});
  assert.deepEqual(one.present,edited.present);
  assert.deepEqual(draftUndoReducer(one,{type:'undo'}).present,state);
});

test('bound stack; no-op update, replacement and finalization are safe boundaries', () => {
  const initial = createDraftUndo(demoState());
  assert.equal(draftUndoReducer(initial,{type:'edit',update: current=>current}), initial);
  let current = initial;
  for(let index=0;index<UNDO_LIMIT+10;index++) current=draftUndoReducer(current,{type:'edit',update: state=>({...state,signatureTotalSales:String(index)})});
  assert.equal(current.past.length,UNDO_LIMIT);
  const fresh = draftUndoReducer(current,{type:'replace',update:newServiceState()});
  assert.equal(fresh.past.length,0);
  assert.equal(draftUndoReducer(fresh,{type:'undo'}),fresh);
  assert.equal(draftUndoReducer(current,{type:'clear'}).past.length,0);
});
