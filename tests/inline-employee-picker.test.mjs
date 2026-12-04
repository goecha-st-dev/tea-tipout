import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newServiceState } from '../src/lib/defaults.ts';
import { addDirectoryEmployee, availableNames } from '../src/lib/employee-directory.ts';
test('role-specific picker shares the existing immutable named-add path', () => {
  const initial = newServiceState();
  const name = availableNames(initial,'server')[0];
  const next = addDirectoryEmployee(initial,'server',name);
  assert.equal(initial.servers.length,0);
  assert.equal(next.servers[0].name,name);
  assert.equal(addDirectoryEmployee(next,'server',name),next);
  assert.equal(addDirectoryEmployee(next,'server',''),next);
  const host = addDirectoryEmployee(next,'host','New Host');
  assert.equal(host.support[0].name,'New Host');
  assert.ok(!host.absentRoles.includes('host'));
});
test('roster uses one inline picker instead of the standalone directory or blank employees', () => {
  const roster = readFileSync(new URL('../src/features/report-components/EmployeesWorkedToday.tsx', import.meta.url),'utf8');
  assert.match(roster, /<InlineEmployeePicker/);
  assert.doesNotMatch(roster, /<EmployeeDirectory|newSupport\(|onAddServer/);
  const picker = readFileSync(new URL('../src/features/InlineEmployeePicker.tsx', import.meta.url),'utf8');
  assert.match(picker, /availableNames\(state, role\)/);
  assert.match(picker, /onChange\(current => addDirectoryEmployee\(current, role, value\)\)/);
});
