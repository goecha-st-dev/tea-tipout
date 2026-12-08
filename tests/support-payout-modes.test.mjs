import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newServer, newSupport } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { editSupportPayout, rolePayoutPool } from '../src/lib/support-payout-edits.ts';
import { withKeepEqual, withoutSupportRate, withSupportRate } from '../src/lib/service-updates.ts';
import { activeSupportRate } from '../src/lib/support-rates.ts';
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
  const state=stateFor('3000.34'),id=state.support[0].id;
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
