import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newServer, newSupport } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { editSupportPayout, rolePayoutPool, currentSupportRate } from '../src/lib/support-payout-edits.ts';
import { withKeepEqual, withoutSupportRate, withSupportRate } from '../src/lib/service-updates.ts';
import { activeSupportRate, signatureRunnerSalesCents, signatureRunnerTipoutCents } from '../src/lib/support-rates.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { calculatorKey, initialCalculator } from '../src/lib/calculator.ts';

const stateFor = (sale='3000.00', count=3) => {
  const state = newServiceState('2026-12-07');
  state.servers = [{...newServer('Server'), netSales:sale,reportedTips:'1000.00'}];
  state.support = Array.from({length:count},(_,i)=>newSupport('busser','Staff '+i));
  return {...state, absentRoles:['runner','bartender','host'], supportRateOverrides:{busser:'3'}};
};
const amounts = result => result.employees.filter(person=>person.role==='busser').map(person=>person.actualCents);
const apply = (state,id,value,mode) => editSupportPayout(state,calculateSettlement(state),id,value,mode);

test('fixed pool redistributes additions and reductions without changing percentage or other role',()=>{
  const state=stateFor();
  const id=state.support[0].id;
  const before=calculateSettlement(state);
  assert.deepEqual(amounts(before),[3000,3000,3000]);
  let next=apply(state,id,'40.00','fixed-pool');
  let after=calculateSettlement(next);
  assert.deepEqual(amounts(after),[4000,2500,2500]);
  assert.equal(after.totals.supportCents,before.totals.supportCents);
  assert.equal(after.totals.serverPoolCents,before.totals.serverPoolCents);
  assert.equal(activeSupportRate(next,'busser'),'3');
  next=apply(next,id,'20.00','fixed-pool');
  after=calculateSettlement(next);
  assert.deepEqual(amounts(after),[2000,3500,3500]);
  assert.equal(after.totals.supportCents,before.totals.supportCents);
  assert.equal(state.support[0].override,'');
  assert.deepEqual(after.errors,[]);
});

test('change-total edits only the target and increases or decreases the total by the same cents',()=>{
  const state=stateFor(),id=state.support[0].id;
  let next=apply(state,id,'43.21','change-total');
  assert.deepEqual(amounts(calculateSettlement(next)),[4321,3000,3000]);
  assert.equal(next.support[1].override,'');
  assert.equal(calculateSettlement(next).totals.supportCents,10321);
  assert.equal(activeSupportRate(next,'busser'),'3');
  next=apply(next,id,'0.00','change-total');
  assert.equal(calculateSettlement(next).totals.supportCents,6000);
  assert.equal(activeSupportRate(next,'busser'),'3');
});

test('reserved pennies remain in pool across manual edits, backup roundtrip and reset',()=>{
  const state={...stateFor('3000.34'),supportRoundingVersion:1,serverRoundingSeed:undefined},id=state.support[0].id;
  const before=calculateSettlement(state);
  assert.equal(rolePayoutPool(state,before,'busser').reserveCents,1);
  let next=apply(state,id,'40.00','fixed-pool');
  let after=calculateSettlement(next);
  assert.equal(after.totals.supportCents,before.totals.supportCents);
  assert.equal(rolePayoutPool(next,after,'busser').poolCents,9001);
  const backup=parseBackup(JSON.stringify(outletBackup(next,[])));
  assert.equal(backup.result.totals.supportCents,9001);
  next=apply(backup.state,id,'41.00','change-total');
  assert.equal(calculateSettlement(next).totals.supportCents,9101);
  const reset=withSupportRate(next,'busser','3');
  assert.equal(reset.supportManualRemainderCents?.busser,undefined);
  assert.deepEqual(amounts(calculateSettlement(reset)),[3000,3000,3000]);
  assert.equal(calculateSettlement(reset).totals.supportCents,9001);
});

test('rejects impossible fixed-pool edits and retains explicit equal pay',()=>{
  const state=stateFor(),id=state.support[0].id;
  assert.throws(()=>apply(state,id,'90.01','fixed-pool'),/exceeds/);
  assert.throws(()=>apply(state,id,'-1','change-total'),/non-negative/);
  const single=stateFor('3000.00',1);
  assert.throws(()=>apply(single,single.support[0].id,'80','fixed-pool'),/No other eligible/);
  const equal=withKeepEqual(state,'busser',true);
  assert.throws(()=>apply(equal,id,'40','fixed-pool'),/Equal pay/);
  const next=apply(equal,id,'40','change-total');
  assert.deepEqual(amounts(calculateSettlement(next)),[4000,4000,4000]);
  assert.equal(activeSupportRate(next,'busser'),'3');
});

test('calculator supports arithmetic, percentages, decimal precision and division by zero',()=>{
  const run=(...keys)=>keys.reduce(calculatorKey,initialCalculator).display;
  assert.equal(run('1','0','0','+','5','%','='),'105');
  assert.equal(run('2','0','×','5','%','='),'1');
  assert.equal(run('0','.','1','+','0','.','2','='),'0.3');
  assert.equal(run('8','÷','2','='),'4');
  assert.equal(run('8','-','2','='),'6');
  assert.equal(run('8','÷','0','='),'Error');
  assert.equal(run('9','8','⌫'),'9');
  assert.equal(run('9','C'),'0');
});

test('live tipout percentage follows actual pool, and fixed redistribution preserves the adjusted rate',()=>{
  const state=stateFor(), id=state.support[0].id;
  assert.equal(currentSupportRate(state,calculateSettlement(state),'busser'),'3%');
  const changed=apply(state,id,'45','change-total');
  const changedResult=calculateSettlement(changed);
  assert.equal(currentSupportRate(changed,changedResult,'busser'),'3.50%');
  assert.deepEqual(amounts(changedResult),[4500,3000,3000]);
  const fixed=apply(changed,id,'35','fixed-pool');
  const fixedResult=calculateSettlement(fixed);
  assert.equal(currentSupportRate(fixed,fixedResult,'busser'),'3.50%');
  assert.equal(fixedResult.totals.supportCents,10500);
  const reduced=apply(fixed,id,'20','change-total');
  assert.equal(currentSupportRate(reduced,calculateSettlement(reduced),'busser'),'3%');
  assert.equal(activeSupportRate(reduced,'busser'),'3');
  const restored=parseBackup(JSON.stringify(outletBackup(changed,[])));
  assert.equal(currentSupportRate(restored.state,restored.result,'busser'),'3.50%');
});

test('tea quantity times $30 times 3% stays independent of cocktail food rate',()=>{
  assert.equal(signatureRunnerSalesCents(100),300000);
  assert.equal(signatureRunnerTipoutCents(100),9000);
  const state=stateFor();
  state.servers[0]={...state.servers[0],signatureQty:'90',signatureUpgradeQty:'8',caviarQty:'2',cocktailFoodSales:'200'};
  state.support=[newSupport('runner','Runner A'),newSupport('runner','Runner B')];
  state.absentRoles=['busser','host','bartender'];
  const before=calculateSettlement(state);
  assert.equal(before.totals.runnerTeaQty,100);
  assert.equal(before.totals.runnerTeaPoolCents,9000);
  assert.equal(before.totals.runnerFoodPoolCents,1000);
  const changed=apply(state,state.support[0].id,'55','change-total');
  const result=calculateSettlement(changed);
  assert.equal(currentSupportRate(changed,result,'runner'),'7.50%');
  assert.equal(result.totals.runnerTeaPoolCents,9000);
  assert.equal(rolePayoutPool(changed,result,'runner').poolCents,10500);
  assert.deepEqual(result.employees.map(p=>p.actualCents),[5500,5000]);
});
