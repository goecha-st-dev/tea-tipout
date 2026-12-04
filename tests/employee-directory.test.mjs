import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultEmployeeDirectory, refreshEmployeePresets } from '../src/lib/employee-presets.ts';
import { newServiceState } from '../src/lib/defaults.ts';
import { availableNames, directoryNames, saveEmployeeName, removeEmployeeName, addDirectoryEmployee,
  carryEmployeeDirectory, restoreEmployeeDirectory, saveWorkingNames, validEmployeeDirectory, addServerSlot, assignServerSlotName } from '../src/lib/employee-directory.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { normalizeState } from '../src/lib/storage.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { demoState } from './fixtures.mjs';

test('save names by role without adding people to the service or changing calculations', () => {
  const state = demoState();
  const saved = saveEmployeeName(state,'server','  Alex  Smith ');
  assert.deepEqual(directoryNames(saved,'server'),['Alex Smith']);
  assert.equal(saveEmployeeName(saved,'server','alex smith'),saved);
  assert.equal(saveEmployeeName(saved,'server','\n'),saved);
  const dual = saveEmployeeName(saved,'host','Alex Smith');
  assert.deepEqual(directoryNames(dual,'host'),['Alex Smith']);
  assert.deepEqual(calculateSettlement(dual),calculateSettlement(state));
});

test('add saved or new employees to today with fresh records and attendance', () => {
  let state = saveEmployeeName({...newServiceState('2026-12-03'),employeeDirectory:[]},'server','Alex');
  state = addDirectoryEmployee(state,'server','alex');
  assert.equal(state.servers[0].name,'Alex');
  assert.equal(state.servers[0].reportedTips,'');
  assert.deepEqual(availableNames(state,'server'),[]);
  assert.equal(addDirectoryEmployee(state,'server','Alex'),state);
  state = addDirectoryEmployee(state,'busser','Jo');
  assert.equal(state.support[0].name,'Jo');
  assert.ok(!state.absentRoles.includes('busser'));
  assert.deepEqual(directoryNames(state,'busser'),['Jo']);
  const removed = removeEmployeeName(state,'busser','Jo');
  assert.equal(removed.support[0].name,'Jo');
  assert.deepEqual(directoryNames(removed,'busser'),[]);
});

test('directory survives service replacement and backups; imports preserve defaults and custom names', () => {
  const state = saveEmployeeName({...newServiceState('2026-12-03'),employeeDirectory:[]},'runner','Sam');
  const next = carryEmployeeDirectory(state,newServiceState('2026-12-04'));
  assert.deepEqual(directoryNames(next,'runner'),['Sam']);
  assert.deepEqual(next.support,[]);
  const backup = parseBackup(JSON.stringify(outletBackup(next,[])));
  assert.deepEqual(directoryNames(backup.state,'runner'),['Margaret','Ricky','Sam']);
  assert.deepEqual(directoryNames(restoreEmployeeDirectory(state,demoState()),'runner'),['Margaret','Ricky','Sam']);
  assert.deepEqual(directoryNames(restoreEmployeeDirectory(state,{...next,employeeDirectory:[]}), 'runner'),['Margaret','Ricky','Sam']);
  assert.deepEqual(normalizeState(next).employeeDirectory,next.employeeDirectory);
});

test('save existing roster names explicitly; reject malformed directory', () => {
  const state = demoState();
  const next = saveWorkingNames(state,'server');
  assert.deepEqual(directoryNames(next,'server'),['Server A','Server B','Server C']);
  assert.deepEqual(next.servers,state.servers);
  assert.equal(saveWorkingNames(next,'server'),next);
  assert.equal(validEmployeeDirectory([{role:'unknown',name:'Alex'}]),false);
  assert.equal(validEmployeeDirectory([{role:'server',name:'Alex'},{role:'server',name:'alex'}]),false);
  assert.equal(normalizeState({...state,employeeDirectory:[{role:'server',name:42}]}),null);
});

test('new service restores built-in employee names without adding attendance', () => {
  const state = newServiceState('2026-12-03');
  assert.equal(state.employeeDirectory.length,24);
  assert.equal(validEmployeeDirectory(state.employeeDirectory),true);
  assert.ok(directoryNames(state,'busser').includes('Asnaku'));
  assert.deepEqual(directoryNames(state,'host'),['Annie','Desi','Lynne']);
  assert.deepEqual(directoryNames(state,'server'),['Chantal','Desi','Forrest','Hiwat','Jocey','Kayla','Mariana','Scoops','Tina']);
  assert.deepEqual(directoryNames(state,'runner'),['Margaret','Ricky']);
  assert.deepEqual(directoryNames(state,'bartender'),['Brooke','Caleb','Christina','Chuck','Ibrahima','Kyle']);
  assert.deepEqual(state.servers,[]);
  assert.deepEqual(state.support,[]);
  assert.deepEqual(defaultEmployeeDirectory(),state.employeeDirectory);
  assert.notEqual(defaultEmployeeDirectory(),state.employeeDirectory);
  assert.deepEqual(carryEmployeeDirectory({...state,employeeDirectory:[]},newServiceState()).employeeDirectory,[]);
  assert.deepEqual(carryEmployeeDirectory(demoState(),newServiceState()).employeeDirectory,state.employeeDirectory);
});

test('older backups cannot overwrite latest defaults; keep custom names from both devices', () => {
  const current = {...newServiceState('2026-12-03'), employeeDirectory:[{role:'server',name:'Alex'}]};
  const old = {...newServiceState('2026-12-01'), employeeDirectory:[{role:'server',name:'alex'},{role:'host',name:'Jamie'}]};
  const restored = restoreEmployeeDirectory(current,old);
  assert.ok(directoryNames(restored,'server').includes('Kayla'));
  assert.ok(directoryNames(restored,'server').includes('Mariana'));
  assert.ok(directoryNames(restored,'server').includes('Tina'));
  assert.ok(directoryNames(restored,'host').includes('Desi'));
  assert.ok(directoryNames(restored,'host').includes('Jamie'));
  assert.equal(directoryNames(restored,'server').filter(n=>n.toLowerCase()==='alex').length,1);
  assert.deepEqual(restored.servers,old.servers);
  assert.deepEqual(restored.support,old.support);
  assert.equal(validEmployeeDirectory(restored.employeeDirectory),true);
  const backup = parseBackup(JSON.stringify(outletBackup(current,[])));
  assert.ok(directoryNames(backup.state,'server').includes('Alex'));
  assert.ok(directoryNames(backup.state,'server').includes('Tina'));
  const full = {...current, employeeDirectory: Array.from({length:200},(_,i)=>({role:'server',name:'Custom '+i}))};
  assert.throws(()=>restoreEmployeeDirectory(full,old), /exceeds 200/);
});

test('numbered server slots do not create directory placeholders; naming preserves the report', () => {
  const initial = newServiceState('2026-12-03');
  const draft = addServerSlot(addServerSlot(initial));
  assert.equal(initial.servers.length, 0);
  assert.equal(draft.servers.length, 2);
  assert.ok(draft.servers.every(server => server.name === ''));
  assert.deepEqual(draft.employeeDirectory, initial.employeeDirectory);
  const first = draft.servers[0];
  first.reportedTips = '125.00';
  first.netSales = '800.00';
  const named = assignServerSlotName(draft, first.id, 'Kayla');
  assert.deepEqual(named.servers[0], {...first, name:'Kayla'});
  assert.equal(named.servers.length,2);
  assert.equal(assignServerSlotName(named, named.servers[1].id, 'kayla'), named);
  assert.equal(assignServerSlotName(named, first.id, ''), named);
  const custom = assignServerSlotName(named, named.servers[1].id, '  New Server  ');
  assert.equal(custom.servers[1].name, 'New Server');
  assert.ok(directoryNames(custom,'server').includes('New Server'));
  assert.equal(custom.servers[1].id, named.servers[1].id);
  assert.ok(calculateSettlement(draft).issues.some(issue => issue.location?.fieldId === 'entry-report-' + first.id));
});

test('name choices exclude assigned names and normalize duplicate directory labels without changing records', () => {
  const state = {...newServiceState(), employeeDirectory: [
    {role:'server',name:'Kayla'}, {role:'server',name:'KAYLA'},
    {role:'server',name:'Tina'}, {role:'server',name:'tina'},
    {role:'host',name:'Kayla'},
  ]};
  const slot = addServerSlot(state);
  const assigned = assignServerSlotName(slot, slot.servers[0].id, 'Kayla');
  assert.deepEqual(availableNames(assigned,'server').map(name=>name.toLowerCase()), ['tina']);
  assert.deepEqual(availableNames(assigned,'host'), ['Kayla']);
  assert.equal(assigned.servers.length,1);
  assert.equal(assigned.servers[0].id,slot.servers[0].id);
  assert.deepEqual(assigned.employeeDirectory,state.employeeDirectory);
});

test('Margaret is added once to existing device directories without modifying the current roster or restoring removed names', () => {
  const old = {...newServiceState(), employeeDirectoryPresetVersion: undefined, employeeDirectory: [{role:'runner',name:'Ricky'},{role:'host',name:'Custom Host'}]};
  const refreshed = refreshEmployeePresets(old);
  assert.deepEqual(directoryNames(refreshed,'runner'), ['Margaret','Ricky']);
  assert.deepEqual(directoryNames(refreshed,'host'), ['Custom Host']);
  assert.deepEqual(refreshed.support, old.support);
  assert.equal(refreshEmployeePresets(refreshed), refreshed);
  const removed = removeEmployeeName(refreshed,'runner','Margaret');
  assert.equal(refreshEmployeePresets(removed), removed);
  assert.equal(normalizeState(refreshed).employeeDirectoryPresetVersion, 1);
});
