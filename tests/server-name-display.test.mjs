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

test('Next server advances to card tips, not the employee name dropdown',()=>{
  const reports=read('src/features/Reports.tsx');
  const fields=read('src/features/report-components/ServerReportFields.tsx');
  const card=read('src/features/report-components/ServerReportCard.tsx');
  const advance=reports.slice(reports.indexOf('const advanceServer ='),reports.indexOf('return (',reports.indexOf('const advanceServer =')));
  assert.ok(advance.includes("reportFieldId(serverId, 'reportedTips')"));
  assert.ok(!advance.includes("entryId('report'"));
  assert.ok(!advance.includes('onChange('));
  assert.ok(fields.includes('id={reportFieldId(server.id,key)}'));
  assert.ok(card.includes('onClick={onNext}'));
  assert.ok(reports.includes('advanceServer(state.servers[index + 1]!.id)'));
});
