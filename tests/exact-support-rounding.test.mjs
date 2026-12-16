import test from 'node:test';
import assert from 'node:assert/strict';
import { equalSupportShares } from '../src/lib/money.ts';
import { newServiceState, newServer, newSupport, useExactSupportRounding } from '../src/lib/defaults.ts';
import { withKeepEqual, addSupportEmployee, updateSupportEmployee, withSplitByHours } from '../src/lib/service-updates.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { independentRunnerShares } from '../src/lib/runner-pools.ts';
import { miscShares } from '../src/lib/misc-tipouts.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';

const sum = values => values.reduce((a,b)=>a+b,0);
const scenario = () => {
  // These screenshot regressions intentionally exercise the historical v1 policy.
  let state = {...newServiceState('2026-12-03'), supportRoundingVersion:1, serverRoundingSeed:undefined};
  state.servers = [
    {...newServer('A'),netSales:'33367.00',reportedTips:'1000.00'},
    {...newServer('B'),netSales:'0',reportedTips:'1000.00'},
    {...newServer('C'),netSales:'0',reportedTips:'1000.00'},
  ];
  for (const name of ['Alem','Victor','Nelson']) state = addSupportEmployee(state,newSupport('busser',name));
  return withKeepEqual({...state,supportRateOverrides:{busser:'4.32'}},'busser',true);
};
test('screenshot case: exactly equal support and the remaining cent goes to the support pool',()=>{
  const state = scenario();
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.totals.busserPoolCents,144145);
  assert.deepEqual(result.employees.filter(e=>e.role==='busser').map(e=>e.actualCents),[48048,48048,48048]);
  assert.equal(result.employees.find(e=>e.name==='Support pool (rounding remainder)').actualCents,1);
  assert.equal(result.totals.supportCents,144145);
  assert.equal(result.totals.serverPoolCents,155855);
  assert.equal(sum(result.assignments.map(a=>a.cents)),144145);
  assert.equal(sum(result.servers.map(s=>s.takeHomeCents)),155855);
  assert.equal(result.totals.supportCents+result.totals.serverPoolCents,result.totals.tipsCents);
  const legacy = calculateSettlement({...state,supportRoundingVersion:undefined});
  assert.deepEqual(legacy.employees.map(e=>e.actualCents),[48049,48048,48048]);
  assert.equal(result.totals.serverPoolCents,legacy.totals.serverPoolCents);
  const backup = parseBackup(JSON.stringify(outletBackup(state,[{id:'old',at:'2026-12-03',state:{...state,supportRoundingVersion:undefined}}])));
  assert.equal(backup.state.supportRoundingVersion,1);
  assert.deepEqual(backup.result.totals,result.totals);
  assert.deepEqual(calculateSettlement(backup.history[0].state).totals,legacy.totals);
  assert.equal(useExactSupportRounding(backup.history[0].state).supportRoundingVersion,2);
  assert.equal(backup.history[0].state.supportRoundingVersion,undefined);
});
test('server equal targets still conserve every cent and differ by at most one',()=>{
  const state=scenario();
  for (const [tips,expectedPool,expectedTargets] of [
    ['1000.00',155855,[51952,51952,51951]],
    ['1000.01',155856,[51952,51952,51952]],
    ['1000.02',155857,[51953,51952,51952]],
  ]) {
    state.servers[0].reportedTips=tips;
    const result=calculateSettlement(state);
    assert.deepEqual(result.errors,[]);
    const targets=result.servers.map(s=>s.targetCents);
    assert.equal(result.totals.serverPoolCents,expectedPool);
    assert.deepEqual(targets,expectedTargets);
    assert.equal(sum(targets),expectedPool);
    assert.deepEqual(result.servers.map(s=>s.takeHomeCents),targets);
    assert.ok(Math.max(...targets)-Math.min(...targets)<=1);
    assert.equal(result.totals.supportCents,144145);
    assert.equal(result.totals.supportCents+expectedPool,result.totals.tipsCents);
  }
});
test('explicit manual equal pay stays synchronized and hourly allocation keeps its original rules',()=>{
  let state=scenario();
  state=updateSupportEmployee(state,state.support[0].id,{override:'480.49'});
  assert.deepEqual(calculateSettlement(state).employees.map(e=>e.actualCents),[48049,48049,48049]);
  state=updateSupportEmployee(state,state.support[0].id,{override:''});
  state=withSplitByHours(state,'busser',true);
  state.support=state.support.map(e=>({...e,eligibleHours:'1'}));
  assert.deepEqual(calculateSettlement(state).employees.map(e=>e.actualCents),[48049,48048,48048]);
});
test('independent runner pools and shared misc equal splits expose remainders for the support pool',()=>{
  const staff=[newSupport('runner','A'),newSupport('runner','B'),{...newSupport('runner','C'),runnerFoodEligible:false}];
  const shares=independentRunnerShares(staff,100,101,false,false,()=>assert.fail('unexpected issue'),true);
  assert.deepEqual(shares.tea,[33,33,33]);
  assert.deepEqual(shares.food,[50,50,0]);
  const misc=['a','b','c'].map(id=>({id,name:id,mode:'fixed',amount:'100.01',percentage:'',quantity:'',unitAmount:'',splitGroupId:'g'}));
  assert.deepEqual([...miscShares(misc,0,true).values()].map(s=>s.cents),[3333,3333,3333]);
  assert.deepEqual(equalSupportShares(2,[true,true,true]),[0,0,0]);
  assert.deepEqual(equalSupportShares(100,[false,false]),[0,0]);
});
