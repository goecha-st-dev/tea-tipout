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
test('roster uses a numbered server slot and retains the inline support picker', () => {
  const roster = readFileSync(new URL('../src/features/report-components/EmployeesWorkedToday.tsx', import.meta.url),'utf8');
  assert.match(roster, /<InlineEmployeePicker/);
  assert.ok(roster.includes('<ServerNamePicker'));
  assert.ok(roster.includes('onChange(addServerSlot)'));
  assert.doesNotMatch(roster, /<EmployeeDirectory|newSupport\(|onAddServer/);
  const picker = readFileSync(new URL('../src/features/InlineEmployeePicker.tsx', import.meta.url),'utf8');
  assert.match(picker, /availableNames\(state, role\)/);
  assert.match(picker, /onChange\(current => addDirectoryEmployee\(current, role, value\)\)/);
});

test('attendance uses one shared multi-select without changing role removal confirmation', () => {
  const roster = readFileSync(new URL('../src/features/report-components/EmployeesWorkedToday.tsx', import.meta.url),'utf8');
  const dropdown = readFileSync(new URL('../src/components/ui/multi-select-dropdown.tsx', import.meta.url),'utf8');
  assert.ok(roster.includes('<MultiSelectDropdown label="Working roles"'));
  assert.ok(roster.includes('selected={activeRoles}'));
  assert.ok(roster.includes('void toggle(role, checked)'));
  assert.ok(roster.includes('if (!await confirmAction('));
  assert.ok(!roster.includes('roster-attendance-grid'));
  assert.ok(dropdown.includes('<DropdownMenuTrigger'));
  assert.ok(dropdown.includes('<DropdownMenuCheckboxItem'));
  assert.ok(dropdown.includes('checked={checked}'));
  assert.ok(dropdown.includes('onCheckedChange={next => onChange(option.value, next)}'));
});

test('roster role headings use the shared inline count including zero', () => {
  const roster = readFileSync(new URL('../src/features/report-components/EmployeesWorkedToday.tsx', import.meta.url),'utf8');
  const disclosure = readFileSync(new URL('../src/components/ui/workspace-disclosure.tsx', import.meta.url),'utf8');
  assert.ok(roster.includes('title={title(role)} count={count(role)}'));
  assert.ok(!roster.includes('description={String(count(role))}'));
  assert.ok(disclosure.includes('count !== undefined'));
  assert.ok(disclosure.includes('<span aria-hidden="true"> · </span>{count}'));
});
