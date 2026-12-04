import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('server card uses its one name picker as the title and keeps print identity',()=>{
  const card=read('src/features/report-components/ServerReportCard.tsx');
  const fields=read('src/features/report-components/ServerReportFields.tsx');
  const shared=read('src/components/ui/section-card.tsx');
  const css=read('src/components/ui/section-card.css');
  assert.ok(card.includes('titleContent={nameField}'));
  assert.ok(!card.includes('nameField={nameField}'));
  assert.ok(fields.includes("field.key !== 'name'"));
  assert.ok(!fields.includes('nameField'));
  assert.ok(shared.includes('section-card-print-title'));
  assert.ok(css.includes('.ui-card-title.section-card-print-title,\n.ui-card-title.settlement-print-title { display: none; }'));
  assert.ok(css.includes('.section-card-title-content { display: none !important; }'));
});
test('roster and report name pickers share the same record by stable server ID',()=>{
  const reports=read('src/features/Reports.tsx');
  const roster=read('src/features/report-components/EmployeesWorkedToday.tsx');
  const picker=read('src/features/ServerNamePicker.tsx');
  assert.ok(reports.includes("id={reportFieldId(server.id, 'name')}"));
  assert.ok(reports.includes('serverId={server.id}'));
  assert.ok(roster.includes('serverId={person.id}'));
  assert.ok(picker.includes('assignServerSlotName(previous, serverId, value)'));
  assert.ok(picker.includes('availableNames(state, \'server\')'));
});

test('report navigation remains manual while Next server is removed',()=>{
  const reports=read('src/features/Reports.tsx');
  const card=read('src/features/report-components/ServerReportCard.tsx');
  assert.doesNotMatch(reports,/advanceServer|onNext=/);
  assert.doesNotMatch(card,/Next server|server-next-button|onNext/);
  assert.ok(reports.includes('onToggle={() => selectServer(server.id)}'));
  assert.ok(card.includes("title={expanded ? 'Close' : 'Edit'}"));
  assert.ok(card.includes('Clear report'));
  assert.ok(reports.includes("entryId('cocktail', drink.id)"));
});
