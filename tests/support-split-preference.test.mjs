import test from 'node:test';
import assert from 'node:assert/strict';
import { preferPracticalSupportSplits } from '../src/lib/support-split-preference.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { newServiceState, newMiscTipout } from '../src/lib/defaults.ts';
import { normalizeState } from '../src/lib/storage.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { demoState } from './fixtures.mjs';

const pay = (employeeId, serverId, cents) => ({
  employeeId, employeeName: 'Recipient ' + employeeId, role: 'bartender',
  serverId, serverName: 'Server ' + serverId, cents,
});
const group = (rows, key) => {
  const result = {};
  for (const row of rows) result[row[key]] = (result[row[key]] ?? 0) + row.cents;
  return result;
};
const splits = rows => new Set(rows.filter(row => rows.filter(r => r.employeeId === row.employeeId).length > 1).map(r => r.employeeId)).size;
const tiny = rows => rows.filter(row => row.cents < 100 && rows.filter(r => r.employeeId === row.employeeId).length > 1).length;
const fixture = () => ({
  paid: [223, 977],
  assignments: [pay('bar','A',23), pay('bar','B',977), pay('other','A',200)],
  transfers: [{fromId:'A',toId:'C',cents:500}],
});
const check = (plan, result) => {
  assert.deepEqual(result.paid, plan.paid);
  assert.deepEqual(result.transfers, plan.transfers);
  assert.deepEqual(group(result.assignments,'serverId'), group(plan.assignments,'serverId'));
  assert.deepEqual(group(result.assignments,'employeeId'), group(plan.assignments,'employeeId'));
  assert.ok(splits(result.assignments) <= splits(plan.assignments));
  assert.ok(tiny(result.assignments) <= tiny(plan.assignments));
  for (const row of result.assignments) {
    assert.ok(Number.isSafeInteger(row.cents) && row.cents > 0);
    const originalEmployee = plan.assignments.find(r => r.employeeId === row.employeeId);
    const originalServer = plan.assignments.find(r => r.serverId === row.serverId);
    assert.equal(row.employeeName, originalEmployee.employeeName);
    assert.equal(row.role, originalEmployee.role);
    assert.equal(row.serverName, originalServer.serverName);
    const payers = result.assignments.filter(r => r.employeeId === row.employeeId);
    assert.ok(payers.length <= 2);
    assert.equal(new Set(payers.map(r => r.serverId)).size, payers.length);
  }
};
test('replace $0.23 / $9.77 with $2.23 / $7.77 by moving a whole $2 obligation', () => {
  const plan = fixture(), original = structuredClone(plan);
  const result = preferPracticalSupportSplits(plan);
  check(plan, result);
  assert.deepEqual(result.assignments, [pay('bar','A',223),pay('bar','B',777),pay('other','B',200)]);
  assert.deepEqual(plan, original);
  assert.equal(tiny(result.assignments),0);
  assert.deepEqual(preferPracticalSupportSplits(plan),result);
});
test('keep unavoidable fragments, genuine sub-dollar whole payouts, and zero-split plans', () => {
  const unavoidable = {paid:[23,977],assignments:[pay('bar','A',23),pay('bar','B',977)],transfers:[]};
  assert.equal(preferPracticalSupportSplits(unavoidable),unavoidable);
  const whole = {paid:[23,977],assignments:[pay('small','A',23),pay('bar','B',977)],transfers:[]};
  assert.equal(preferPracticalSupportSplits(whole),whole);
});
test('new service uses preference and old history / backup reproduces old instructions', () => {
  const state = newServiceState('2026-12-01');
  const template = demoState().servers[0];
  state.servers = ['102.23','109.77'].map((reportedTips,i)=>({
    ...template,id:i?'B':'A',name:i?'B':'A',reportedTips,
    netSales:'0',cocktailFoodSales:'0',liquorSales:'0',signatureQty:'0',
    signatureUpgradeQty:'0',caviarQty:'0',excludedSales:{},excludedQuantities:{},
  }));
  state.miscTipouts = ['10','2'].map((amount,i)=>({...newMiscTipout(),id:'M'+i,name:'Support '+i,amount}));
  const legacy = {...state,supportSplitPreferenceVersion:undefined};
  const old = calculateSettlement(legacy), current = calculateSettlement(state);
  assert.deepEqual(old.errors, []);
  assert.deepEqual(current.errors, []);
  assert.equal(tiny(old.assignments),1);
  assert.equal(tiny(current.assignments),0);
  assert.deepEqual(current.totals,old.totals);
  assert.deepEqual(current.servers,old.servers);
  check({paid:old.servers.map(s=>s.supportPaidCents),assignments:old.assignments,transfers:old.transfers},
    {paid:current.servers.map(s=>s.supportPaidCents),assignments:current.assignments,transfers:current.transfers});
  const restored = parseBackup(JSON.stringify(outletBackup(state,[{id:'old',at:'2026-12-01T00:00:00Z',state:legacy}])));
  assert.equal(restored.state.supportSplitPreferenceVersion,1);
  assert.equal(restored.history[0].state.supportSplitPreferenceVersion,undefined);
  assert.deepEqual(restored.result.assignments,current.assignments);
  assert.deepEqual(calculateSettlement(restored.history[0].state).assignments,old.assignments);
  assert.equal(normalizeState({...state,supportSplitPreferenceVersion:99}),null);
});
test('randomized valid support matrices preserve both margins, split limits and deterministic output', () => {
  let seed=431;
  const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const started=performance.now();
  for(let i=0;i<500;i++){
    const assignments=[];
    const count=2+next(10);
    const donors=2+next(5);
    for(let j=0;j<count;j++){
      const a=next(donors), b=(a+1+next(donors-1))%donors;
      assignments.push(pay('P'+j,'D'+a,1+next(1000)));
      if(next(3)!==0) assignments.push(pay('P'+j,'D'+b,1+next(1000)));
    }
    const totals=group(assignments,'serverId');
    const plan={assignments,paid:Array.from({length:donors},(_,j)=>totals['D'+j]??0),transfers:[]};
    const original=structuredClone(plan),result=preferPracticalSupportSplits(plan);
    check(plan,result);
    assert.deepEqual(plan,original);
    assert.deepEqual(preferPracticalSupportSplits(plan),result);
  }
  console.log('500 synthetic practical-split checks (including assertions and repeat): '+(performance.now()-started).toFixed(1)+'ms');
});
