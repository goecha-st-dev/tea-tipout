import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServiceUndo, recordServiceChange, editService, undoServiceChange } from '../src/lib/service-undo.ts';
import { UNDO_LIMIT } from '../src/lib/draft-undo.ts';
import { newServer, newSupport, newServiceState } from '../src/lib/defaults.ts';
import { demoState } from './fixtures.mjs';

const initial = () => {
  const state=demoState();
  return {state,history:[{id:'a',at:'2026-12-01T00:00:00Z',state},{id:'b',at:'2026-12-02T00:00:00Z',state}]};
};
test('undo additions and deletions in reverse chronological order across draft and history',()=>{
  const before=initial();
  let stack=createServiceUndo(before);
  const server=newServer('Added server');
  stack=editService(stack,s=>({...s,servers:[...s.servers,server]}));
  const added=stack.present;
  stack=recordServiceChange(stack,{...stack.present,history:stack.present.history.filter(x=>x.id!=='a')});
  const deleted=stack.present;
  stack=editService(stack,s=>({...s,support:[...s.support,newSupport('host','Added host')]}));
  stack=undoServiceChange(stack);
  assert.deepEqual(stack.present,deleted);
  stack=undoServiceChange(stack);
  assert.deepEqual(stack.present,added);
  assert.deepEqual(stack.present.history,before.history);
  stack=undoServiceChange(stack);
  assert.deepEqual(stack.present,before);
});
test('saving, starting a new service and importing a backup are independently reversible',()=>{
  const before=initial();
  let stack=createServiceUndo(before);
  const saved={...before,history:[{id:'c',at:'2026-12-03T00:00:00Z',state:before.state},...before.history]};
  stack=recordServiceChange(stack,saved);
  stack=editService(stack,newServiceState());
  const fresh=stack.present;
  stack=recordServiceChange(stack,{state:demoState(),history:[]});
  stack=undoServiceChange(stack); assert.deepEqual(stack.present,fresh);
  stack=undoServiceChange(stack); assert.deepEqual(stack.present,saved);
  stack=undoServiceChange(stack); assert.deepEqual(stack.present,before);
});
test('stack is bounded and no-op changes do not consume undo steps',()=>{
  let stack=createServiceUndo(initial());
  assert.equal(editService(stack,s=>s),stack);
  for(let i=0;i<UNDO_LIMIT+5;i++) stack=editService(stack,s=>({...s,date:String(i)}));
  assert.equal(stack.past.length,UNDO_LIMIT);
});
test('global Undo remains available in saved history and calls the unified service timeline',()=>{
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  const hook=readFileSync(new URL('../src/hooks/useTipoutService.ts',import.meta.url),'utf8');
  assert.match(app,/canUndo=\{service\.canUndo\}/);
  assert.match(app,/onUndo=\{service\.undo\}/);
  assert.match(hook,/publish\(recordServiceChange\(before,\{\.\.\.before\.present,history:nextHistory\}\)\)/);
  assert.match(hook,/replaceBackupStorage\(localStorage, storageKeys\(\), next\.present\.state, next\.present\.history\)/);
});
