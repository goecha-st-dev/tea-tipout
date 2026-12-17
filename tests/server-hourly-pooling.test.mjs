import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newServiceState, newServer, newSupport } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { checkoutTotals } from '../src/lib/analytics.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { settlementDetailLines } from '../src/lib/settlement-report.ts';
import { reportFieldId } from '../src/lib/validation-targets.ts';

function fixture() {
  const state = newServiceState('2026-12-17');
  state.serverSplit = 'hours';
  state.servers = [
    {...newServer('QA Full A','A'),reportedTips:'500.00',netSales:'5000.00',hours:'8'},
    {...newServer('QA Full B','B'),reportedTips:'300.00',hours:'8'},
    {...newServer('QA Short','C'),reportedTips:'200.00',hours:'4'},
  ];
  state.absentRoles = ['host','runner','bartender'];
  state.support = [{...newSupport('busser','QA Busser'),id:'support'}];
  return state;
}

test('hourly pool subtracts actual support first, reconciles and preserves direct payment constraints',()=>{
  const state=fixture();
  const result=calculateSettlement(state);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.totals.supportCents,10000);
  assert.equal(result.totals.serverPoolCents,90000);
  assert.deepEqual(result.servers.map(s=>s.targetCents),[36000,36000,18000]);
  assert.deepEqual(result.servers.map(s=>s.takeHomeCents),[36000,36000,18000]);
  assert.equal(result.assignments.reduce((sum,p)=>sum+p.cents,0),10000);
  assert.ok(new Set(result.assignments.map(p=>p.serverId)).size<=2);
  for(const transfer of result.transfers) {
    const to=result.servers.find(s=>s.id===transfer.toId);
    assert.equal(to.supportPaidCents,0);
    assert.ok(to.reportedCents<to.targetCents);
    assert.ok(!result.transfers.some(other=>other.fromId===to.id));
  }
  for(const server of result.servers) {
    assert.equal(checkoutTotals(server).reportTakeHomeCents+server.transferInCents,server.takeHomeCents);
  }
  const restored=parseBackup(JSON.stringify(outletBackup(state,[])));
  assert.equal(restored.state.serverSplit,'hours');
  assert.deepEqual(restored.state.servers.map(s=>s.hours),['8','8','4']);
  assert.deepEqual(restored.result.servers.map(s=>s.targetCents),[36000,36000,18000]);
  assert.match(settlementCsv(state,result),/"Shift hours"/);
  assert.match(settlementDetailLines(state,result).join('\n'),/Hourly take-home target: \$360\.00/);
});

test('equal mode remains the default; toggling does not discard hours; blank or invalid hourly inputs block checkout',()=>{
  assert.equal(newServiceState().serverSplit,'equal');
  const state=fixture();
  for(const invalid of ['', '25', '-1', '1.234']) {
    const changed={...state,servers:state.servers.map((s,i)=>i===2?{...s,hours:invalid}:s)};
    assert.ok(calculateSettlement(changed).issues.some(issue=>issue.location?.fieldId===reportFieldId('C','hours')));
  }
  const equal=calculateSettlement({...state,serverSplit:'equal'});
  assert.deepEqual(equal.errors,[]);
  assert.deepEqual(equal.servers.map(s=>s.targetCents),[30000,30000,30000]);
  const zero={...state,servers:state.servers.map((s,i)=>i===2?{...s,hours:'0'}:s)};
  const result=calculateSettlement(zero);
  assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.servers.map(s=>s.targetCents),[45000,45000,0]);
  const allZero={...state,servers:state.servers.map(s=>({...s,hours:'0'}))};
  assert.ok(calculateSettlement(allZero).errors.some(e=>e.includes('Enter server hours')));
});

test('settlement exposes an on-demand calculator with isolated edits and shared allocation',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const tool=read('src/features/settlement-components/ServerHoursCalculator.tsx');
  assert.match(tool,/useState\(false\)/);
  assert.match(tool,/calculateSettlement\(candidate\)/);
  assert.match(tool,/disabled=\{!valid\}/);
  assert.match(tool,/onChange\(candidate\); if \(!fromTools\) onClose\(\)/);
  assert.match(tool,/EditableWorkspaceGrid/);
  assert.match(read('src/features/Results.tsx'),/<ServerHoursCalculator state=\{state\} onChange=\{onChange\}/);
  assert.match(read('src/features/Reports.tsx'),/splitByHours=\{state.serverSplit === 'hours'\}/);
  assert.match(read('src/features/report-components/ServerReportFields.tsx'),/field.key !== 'hours' \|\| splitByHours/);
});

test('settlement-only server shares the existing pool without adding POS sales, tips, or changing support', () => {
  const base = fixture();
  const before = calculateSettlement(base);
  const extra = { id: 'D', name: 'QA Late Server', hours: '4' };
  const state = { ...base, version: 7, settlementOnlyServers: [extra] };
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.totals, before.totals);
  assert.deepEqual(result.employees, before.employees);
  assert.deepEqual(result.servers.map(server => server.takeHomeCents), [30000, 30000, 15000, 15000]);
  const late = result.servers.at(-1);
  assert.equal(late.reportedCents, 0);
  assert.equal(late.salesCents, 0);
  assert.equal(late.transferInCents, 15000);
  assert.equal(late.supportPaidCents + late.transferOutCents, 0);
  assert.ok(result.transfers.filter(transfer => transfer.toId === late.id).length <= 2);
  assert.equal(state.servers.length, 3);
  assert.deepEqual(state.employeeDirectory, base.employeeDirectory);
  const restored = parseBackup(JSON.stringify(outletBackup(state, [{ id: 'saved', at: '2026-12-17T03:00:00Z', state }])));
  assert.deepEqual(restored.state.settlementOnlyServers, [extra]);
  assert.deepEqual(restored.history[0].state.settlementOnlyServers, [extra]);
  assert.deepEqual(JSON.parse(JSON.stringify(restored.result)), JSON.parse(JSON.stringify(result)));
  assert.match(settlementCsv(state, result), /"QA Late Server","Hourly take-home target","","150\.00"/);
  assert.match(settlementDetailLines(state, result).join('\n'), /Receive \$150\.00 from QA Full [AB]/);
});

test('rejects duplicate names and invalid hours; validates IDs and does not accept an unversioned payout row', () => {
  const base = fixture();
  const extra = { id: 'D', name: 'QA Late Server', hours: '4' };
  const state = { ...base, version: 7, settlementOnlyServers: [extra] };
  const replace = patch => ({ ...state, settlementOnlyServers: [{ ...extra, ...patch }] });
  assert.match(calculateSettlement(replace({ name: ' qa  full a ' })).errors.join(), /already on the server list/);
  assert.match(calculateSettlement(replace({ name: '' })).errors.join(), /enter a name/i);
  assert.match(calculateSettlement(replace({ hours: '' })).errors.join(), /enter shift hours/i);
  assert.ok(calculateSettlement(replace({ hours: '30' })).errors.length);
  assert.equal(calculateSettlement(replace({ hours: '0' })).servers.at(-1).takeHomeCents, 0);
  for (const invalid of [replace({ id: 'A' }), replace({ id: 'support' }), { ...state, version: 6 }]) {
    assert.throws(() => parseBackup(JSON.stringify(outletBackup(invalid, []))), /Unsupported service data/);
  }
});
