import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newServer, newSupport, newMiscTipout, useExactSupportRounding } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { allocateServerTargets } from '../src/lib/server-rounding.ts';
import { editSupportPayout, rolePayoutPool } from '../src/lib/support-payout-edits.ts';
import { withKeepEqual } from '../src/lib/service-updates.ts';
import { normalizeState, settlementCsv } from '../src/lib/storage.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementPdf } from '../src/lib/pdf-export.ts';

const setup = () => {
  const state = newServiceState('2026-12-12');
  state.serverRoundingSeed = 'test-seed';
  state.servers = [
    {...newServer('A','A'),netSales:'1003.00',reportedTips:'100.00'},
    {...newServer('B','B'),netSales:'0',reportedTips:'100.00'},
  ];
  state.support = Array.from({length:4},(_,i)=>({...newSupport('busser','Busser '+i),id:'P'+i}));
  state.absentRoles = ['host','bartender','runner'];
  state.supportRateOverrides = {busser:'1'};
  return state;
};
const sum = rows => rows.reduce((a,b)=>a+b,0);
const amounts = r => r.employees.filter(p=>p.role==='busser').map(p=>p.actualCents);
const verify = (state, result) => {
  assert.deepEqual(result.errors,[]);
  assert.equal(result.totals.supportCents+result.totals.serverPoolCents,result.totals.tipsCents);
  assert.equal(sum(result.servers.map(s=>s.takeHomeCents)),result.totals.serverPoolCents);
  assert.equal(sum(result.assignments.map(p=>p.cents)),result.totals.supportCents);
  assert.ok(result.employees.every(p=>state.support.some(s=>s.id===p.id) || state.miscTipouts.some(s=>s.id===p.id)));
  for(const p of result.employees){
    const paid=result.assignments.filter(a=>a.employeeId===p.id);
    assert.equal(sum(paid.map(a=>a.cents)),p.actualCents);
    assert.ok(new Set(paid.map(a=>a.serverId)).size<=2);
  }
  assert.ok(result.servers.every(s=>s.takeHomeCents===s.targetCents));
};

test('three residual cents go to real support recipients; no phantom receipt or export',async()=>{
  const state=setup(),result=calculateSettlement(state);
  verify(state,result);
  assert.deepEqual(amounts(result),[251,251,251,250]);
  assert.equal(result.totals.supportCents,1003);
  assert.equal(rolePayoutPool(state,result,'busser').reserveCents,0);
  assert.doesNotMatch(settlementCsv(state,result),/Support pool \(rounding remainder\)/);
  assert.doesNotMatch(await settlementPdf(state,result).text(),/rounding remainder/i);
});

test('explicit Equal pay remains exact and indivisible cents stay with servers',()=>{
  const state=withKeepEqual(setup(),'busser',true),result=calculateSettlement(state);
  verify(state,result);
  assert.deepEqual(amounts(result),[250,250,250,250]);
  assert.equal(result.totals.busserPoolCents,1003);
  assert.equal(result.totals.supportCents,1000);
  assert.equal(result.totals.serverPoolCents,19000);
  assert.equal(rolePayoutPool(state,result,'busser').reserveCents,0);
  const override=editSupportPayout(state,result,state.support[0].id,'3.00','change-total');
  const after=calculateSettlement(override);
  verify(override,after);
  assert.deepEqual(amounts(after),[300,300,300,300]);
});

test('fixed-pool edits keep real recipient total and never recreate a reserve',()=>{
  const state=setup(),before=calculateSettlement(state);
  const next=editSupportPayout(state,before,state.support[0].id,'3.00','fixed-pool');
  const after=calculateSettlement(next);
  verify(next,after);
  assert.equal(after.totals.supportCents,before.totals.supportCents);
  assert.equal(amounts(after)[0],300);
  assert.equal(rolePayoutPool(next,after,'busser').reserveCents,0);
});

test('legacy records retain reserve while new policy and seed survive JSON',()=>{
  const state=setup(),legacy={...state,supportRoundingVersion:1,serverRoundingSeed:undefined};
  const old=calculateSettlement(legacy),current=calculateSettlement(state);
  assert.ok(old.employees.some(p=>p.name==='Support pool (rounding remainder)'&&p.actualCents===3));
  const restored=parseBackup(JSON.stringify(outletBackup(state,[{id:'old',at:'2026-12-12T00:00:00Z',state:legacy}])));
  assert.equal(restored.state.supportRoundingVersion,2);
  assert.equal(restored.state.serverRoundingSeed,'test-seed');
  // Backup normalization adds optional undefined properties. Compare the
  // complete JSON-representable result, including every financial instruction.
  const serialized = result => JSON.parse(JSON.stringify(result));
  assert.deepEqual(serialized(restored.result),serialized(current));
  assert.deepEqual(serialized(calculateSettlement(restored.history[0].state)),serialized(old));
  assert.equal(useExactSupportRounding(state),state);
  assert.equal(normalizeState({...state,serverRoundingSeed:undefined}),null);
  assert.equal(normalizeState({...state,supportRoundingVersion:99}),null);
});

test('seeded server ties are repeatable, roster-order independent and exclude zero hours',()=>{
  const a=allocateServerTargets(101,[1,1,0],['A','B','C'],'test-seed');
  assert.equal(sum(a),101); assert.equal(a[2],0); assert.equal(Math.abs(a[0]-a[1]),1);
  assert.deepEqual(a,allocateServerTargets(101,[1,1,0],['A','B','C'],'test-seed'));
  assert.deepEqual([a[1],a[0],a[2]],allocateServerTargets(101,[1,1,0],['B','A','C'],'test-seed'));
  const winners=new Set(Array.from({length:100},(_,i)=>allocateServerTargets(101,[1,1],['A','B'],'seed-'+i).indexOf(51)));
  assert.equal(winners.size,2);
});

test('shared misc pool and separate runner pools allocate to eligible people only',()=>{
  const state=setup();
  state.support=[{...newSupport('runner','Tea'),id:'T',runnerTeaEligible:true,runnerFoodEligible:false},
    {...newSupport('runner','Both'),id:'BOTH',runnerTeaEligible:true,runnerFoodEligible:true},
    {...newSupport('runner','Food'),id:'F',runnerTeaEligible:false,runnerFoodEligible:true}];
  state.absentRoles=['busser','bartender','host'];
  state.servers[0]={...state.servers[0],signatureQty:'1',cocktailFoodSales:'10.20'};
  state.miscTipouts=[0,1].map(i=>({...newMiscTipout(),id:'M'+i,name:'Misc '+i,amount:'1.01',splitGroupId:'G'}));
  const r=calculateSettlement(state);
  verify(state,r);
  assert.equal(r.totals.runnerTeaPoolCents,90);
  assert.equal(r.totals.runnerFoodPoolCents,51);
  assert.equal(r.employees.find(p=>p.id==='F').runnerTeaCents,0);
  assert.equal(r.employees.find(p=>p.id==='T').runnerFoodCents,0);
  assert.equal(sum(r.employees.filter(p=>p.role==='runner').map(p=>p.actualCents)),141);
  assert.equal(sum(r.employees.filter(p=>p.role==='misc').map(p=>p.actualCents)),101);
});

test('no support recipients and varied cent totals preserve server reconciliation',()=>{
  const state=setup();state.support=[];state.absentRoles=['busser','host','bartender','runner'];
  for(let i=0;i<100;i++){
    state.servers[0]={...state.servers[0],reportedTips:(100+i/100).toFixed(2)};
    const r=calculateSettlement(state);verify(state,r);
    assert.equal(r.totals.supportCents,0);
    assert.ok(Math.abs(r.servers[0].takeHomeCents-r.servers[1].takeHomeCents)<=1);
  }
});

test('legacy active draft and imported backup remove the remainder without rewriting history', () => {
  const legacy = {...withKeepEqual(setup(),'busser',true), supportRoundingVersion:1, serverRoundingSeed:undefined, supportSplitPreferenceVersion:undefined};
  const archive = {id:'legacy',at:'2026-12-12T00:00:00Z',state:legacy};
  const old = calculateSettlement(legacy);
  assert.equal(old.employees.find(p=>p.id==='support-pool-rounding').actualCents,3);
  const parsed = parseBackup(JSON.stringify(outletBackup(legacy,[archive])));
  for (const input of [legacy, parsed.state, {...legacy,supportRoundingVersion:undefined}]) {
    const before = structuredClone(input);
    const active = useExactSupportRounding(input);
    assert.equal(active.supportRoundingVersion,2);
    assert.equal(active.supportSplitPreferenceVersion,1);
    assert.equal(useExactSupportRounding(active),active);
    assert.equal(useExactSupportRounding(input).serverRoundingSeed,active.serverRoundingSeed);
    assert.deepEqual(input,before);
    const current = calculateSettlement(active);
    verify(active,current);
    assert.deepEqual(amounts(current),[250,250,250,250]);
    assert.equal(current.totals.supportCents,1000);
    assert.equal(current.totals.serverPoolCents,19000);
    assert.doesNotMatch(settlementCsv(active,current),/Support pool \\(rounding remainder\\)/);
    assert.equal(normalizeState(active).serverRoundingSeed,active.serverRoundingSeed);
  }
  assert.equal(parsed.history[0].state.supportRoundingVersion,1);
  assert.equal(calculateSettlement(parsed.history[0].state).employees.find(p=>p.id==='support-pool-rounding').actualCents,3);
});
