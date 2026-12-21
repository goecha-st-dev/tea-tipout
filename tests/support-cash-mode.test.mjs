import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newServer, newSupport, newMiscTipout } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { withSupportCashMode, supportCashMode, wholeDollarCents, wholeEqualShare, supportCashAdjustment } from '../src/lib/support-cash-mode.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { validState } from '../src/lib/storage.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementSummaryLines } from '../src/lib/settlement-report.ts';
import { editSupportPayout, currentSupportRate } from '../src/lib/support-payout-edits.ts';
const sum = values => values.reduce((a,b)=>a+b,0);
const fixture = (tips=['100.02'], amount='42.23') => ({
  ...newServiceState('2026-12-19'), serverRoundingSeed:'cash-test',
  servers: tips.map((reportedTips,i)=>({...newServer('Server '+i,'server-'+i),reportedTips})),
  miscTipouts: [{...newMiscTipout(),id:'support-misc',name:'QA Setup',amount}],
});
const reconcile = result => {
  assert.deepEqual(result.errors,[]);
  assert.equal(sum(result.assignments.map(p=>p.cents)),result.totals.supportCents);
  assert.equal(sum(result.servers.map(s=>s.takeHomeCents))+result.totals.supportCents,result.totals.tipsCents);
  assert.ok(result.assignments.every(p=>p.cents%100===0));
  assert.ok(result.employees.every(e=>e.actualCents%100===0));
  for(const employee of result.employees) {
    const rows=result.assignments.filter(p=>p.employeeId===employee.id);
    assert.ok(new Set(rows.map(p=>p.serverId)).size<=2);
    assert.equal(sum(rows.map(p=>p.cents)),employee.actualCents);
  }
};
test('round upward once, including exact dollars and zero',()=>{
  assert.deepEqual([0,1,23,100,1201,1299,1300].map(wholeDollarCents),[0,100,100,100,1300,1300,1300]);
  assert.equal(wholeEqualShare(2401,2),1300);
});
test('toggle preserves source data, exact tips, history and exports',()=>{
  const exact=fixture(), whole=withSupportCashMode(exact,'whole');
  assert.equal(supportCashMode(exact),'exact');
  assert.equal(whole.version,8);
  assert.equal(validState(whole),true);
  assert.equal(validState({...whole,supportCashMode:undefined}),false);
  assert.equal(validState({...exact,supportCashMode:'whole'}),false);
  assert.equal(calculateSettlement(exact).totals.supportCents,4223);
  const result=calculateSettlement(whole);
  reconcile(result);
  assert.equal(result.totals.supportCents,4300);
  assert.equal(result.totals.tipsCents,10002);
  assert.equal(result.servers[0].takeHomeCents,5702);
  assert.equal(supportCashAdjustment(result),77);
  assert.ok(settlementSummaryLines(whole,result).some(line=>line.includes('Whole dollars')&&line.includes('$0.77')));
  const parsed=parseBackup(JSON.stringify(outletBackup(whole,[{id:'old',at:'2026-12-19T00:00:00Z',state:exact}])));
  assert.equal(parsed.state.supportCashMode,'whole');
  assert.equal(parsed.result.totals.supportCents,4300);
  assert.equal(calculateSettlement(parsed.history[0].state).totals.supportCents,4223);
  const restored=withSupportCashMode(parsed.state,'exact');
  assert.equal(restored.version,6);
  assert.equal(calculateSettlement(restored).totals.supportCents,4223);
  assert.deepEqual(restored.servers,exact.servers);
  // Backup normalization may materialize optional fields as undefined.
  // Compare the persisted records while still checking every serialized value.
  assert.deepEqual(JSON.parse(JSON.stringify(restored.miscTipouts)), JSON.parse(JSON.stringify(exact.miscTipouts)));
  assert.equal(calculateSettlement(withSupportCashMode(restored,'whole')).totals.supportCents,4300);
});
test('two remainder cents may be allocated to B and C, never to support or extra pennies on one server',()=>{
  const state=withSupportCashMode(fixture(['251.00','254.01','254.01','251.00'],'4.23'),'whole');
  state.miscTipouts.push({...newMiscTipout(),id:'support-second',name:'QA Second',amount:'4.23'});
  const result=calculateSettlement(state);
  reconcile(result);
  assert.deepEqual(result.servers.map(s=>s.takeHomeCents),[25000,25001,25001,25000]);
  assert.equal(result.totals.supportCents,1000);
  assert.equal(result.transfers.length,0);
  assert.deepEqual(result,calculateSettlement(state));
});
test('split support payments are whole dollars and server transfers remain cent-precise',()=>{
  const split=calculateSettlement(withSupportCashMode(fixture(['110.00','110.00'],'19.23'),'whole'));
  reconcile(split);
  assert.deepEqual(split.assignments.map(p=>p.cents),[1000,1000]);
  const transfer=calculateSettlement(withSupportCashMode(fixture(['220.02','80.00'],'19.23'),'whole'));
  reconcile(transfer);
  assert.equal(transfer.totals.supportCents,2000);
  assert.equal(transfer.transfers.reduce((s,t)=>s+t.cents,0),6001);
  assert.deepEqual(transfer.servers.map(s=>s.takeHomeCents),[14001,14001]);
});
test('infeasible whole-dollar settlement never changes tips or silently switches mode',()=>{
  const state=withSupportCashMode(fixture(['100.50','100.50'],'0.80'),'whole');
  const result=calculateSettlement(state);
  assert.match(result.errors.join(' '),/No whole-dollar/);
  assert.equal(result.totals.tipsCents,20100);
  assert.equal(result.totals.supportCents,100);
  assert.equal(result.assignments.length,0);
  const exact=calculateSettlement(withSupportCashMode(state,'exact'));
  assert.deepEqual(exact.errors,[]);
  assert.equal(exact.totals.supportCents,80);
  assert.match(calculateSettlement(withSupportCashMode(fixture(['0.99'],'0.90'),'whole')).errors.join(' '),/exceed/);
});
test('explicit equal pay uses pre-floor share and manual edits preserve nominal rate',()=>{
  const state=fixture(['1000.00'],'0');
  state.miscTipouts=[];
  state.servers[0].netSales='1200.50';
  state.support=[newSupport('busser','QA A'),newSupport('busser','QA B')];
  state.absentRoles=['host','runner','bartender'];
  state.supportRateOverrides={busser:'2'};
  state.supportKeepEqual={busser:true};
  const whole=withSupportCashMode(state,'whole');
  const result=calculateSettlement(whole);
  reconcile(result);
  assert.equal(result.totals.busserPoolCents,2401);
  assert.deepEqual(result.employees.map(p=>p.actualCents),[1300,1300]);
  assert.equal(currentSupportRate(whole,result,'busser'),'2%');
  const manual=editSupportPayout(whole,result,state.support[0].id,'12.25','change-total');
  assert.deepEqual(manual.support.map(e=>e.override),['12.25','12.25']);
  assert.deepEqual(calculateSettlement(manual).employees.map(e=>e.actualCents),[1300,1300]);
  assert.deepEqual(calculateSettlement(withSupportCashMode(manual,'exact')).employees.map(e=>e.actualCents),[1225,1225]);
});
test('runner tea and food are added before rounding, and hourly server targets retain cents',()=>{
  const state=fixture(['201.02','100.01'],'0');
  state.miscTipouts=[];
  state.servers[0].signatureQty='1';
  state.servers[0].cocktailFoodSales='2.00';
  state.servers[0].hours='2';
  state.servers[1].hours='1';
  state.serverSplit='hours';
  state.support=[newSupport('runner','QA Runner')];
  state.absentRoles=['host','busser','bartender'];
  state.supportRateOverrides={runner:'5'};
  const result=calculateSettlement(withSupportCashMode(state,'whole'));
  reconcile(result);
  assert.equal(result.totals.runnerTeaPoolCents,90);
  assert.equal(result.totals.runnerFoodPoolCents,10);
  assert.equal(result.totals.supportCents,100);
  assert.equal(sum(result.servers.map(s=>s.takeHomeCents)),30003);
});
