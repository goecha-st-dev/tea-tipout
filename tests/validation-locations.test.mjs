import test from 'node:test';
import assert from 'node:assert/strict';
import { demoState } from './fixtures.mjs';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { newMiscTipout } from '../src/lib/defaults.ts';
import { reportFieldId, supportFieldId, miscFieldId, cocktailFieldId } from '../src/lib/validation-targets.ts';

test('validation retains messages and identifies precise report records even with duplicate names', () => {
  const state=demoState();
  state.servers[0].name=state.servers[1].name='Same';
  state.servers[0].reportedTips='';
  state.servers[1].signatureUpgradeQty='999999';
  const result=calculateSettlement(state);
  assert.deepEqual(result.issues.map(i=>i.message),result.errors);
  assert.ok(result.issues.some(i=>i.location?.fieldId===reportFieldId(state.servers[0].id,'reportedTips')));
  assert.ok(result.issues.some(i=>i.location?.fieldId===reportFieldId(state.servers[1].id,'signatureUpgradeQty')));
});

test('invalid support and misc amounts point to editable rows, cocktail price opens catalog',()=>{
  const state=demoState();
  state.support[0].override='bad';
  state.miscTipouts=[{...newMiscTipout(),id:'misc-test',name:'Extra',amount:''}];
  state.drinks[0].price='bad';
  const r=calculateSettlement(state);
  assert.ok(r.issues.some(i=>i.location?.fieldId===supportFieldId(state.support[0].id,'payout')&&i.location?.tab==='staff'));
  assert.ok(r.issues.some(i=>i.location?.fieldId===miscFieldId('misc-test','amount')&&i.location?.role==='misc'));
  assert.ok(r.issues.some(i=>i.location?.fieldId===cocktailFieldId(state.drinks[0].id,'price')&&i.location?.catalog));
});
