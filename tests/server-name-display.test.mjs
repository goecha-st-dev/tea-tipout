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
  assert.ok(card.includes('title="" open={false} toggleText="Details"'));
  const settlement=read('src/features/settlement-components/ServerSettlementCard.tsx');
  assert.ok(settlement.includes('toggleText="Details"'));
  assert.ok(card.includes('server-card-details-trigger'));
  assert.ok(card.includes('title="Collapse" open={true}'));
  assert.ok(card.includes('Clear report'));
  assert.ok(reports.includes("entryId('cocktail', drink.id)"));
});

test('report disclosure shows Details when collapsed and collapse at both ends when expanded',()=>{
  const card=read('src/features/report-components/ServerReportCard.tsx');
  const css=read('src/features/report-components/report-components.css');
  assert.ok(card.includes('{!expanded && <WorkspaceDisclosureToggle'));
  assert.ok(card.includes('{expanded && <WorkspaceDisclosureToggle className="server-card-collapse no-print"'));
  assert.ok(card.indexOf('Clear report')<card.indexOf('<ServerReportFields'));
  assert.ok(card.indexOf('title="Collapse"')>card.indexOf('<ServerTipCalculator'));
  assert.ok(card.includes('onClick={onClearReport}'));
  assert.ok(css.includes('.server-card-collapse.workspace-disclosure-toggle'));
});

test('collapse footer uses the shared directional arrow and a quiet compact touch target',()=>{
  const card=read('src/features/report-components/ServerReportCard.tsx');
  const shared=read('src/components/ui/workspace-disclosure.tsx');
  const css=read('src/features/report-components/report-components.css');
  assert.ok(card.includes('title="Collapse" open={true} indicator="arrow"'));
  assert.ok(shared.includes("indicator = 'chevron'"));
  assert.ok(shared.includes("indicator === 'arrow' ? (open ? <ArrowUp"));
  const rule=css.slice(css.indexOf('.server-card-collapse.workspace-disclosure-toggle {'));
  assert.match(rule,/width: fit-content; min-height: 44px/);
  assert.match(rule,/border: 0;/);
  assert.match(rule,/background: transparent/);
});

test('expanded report has a top collapse arrow before Clear report and retains the bottom collapse control', () => {
  const card = read('src/features/report-components/ServerReportCard.tsx');
  const css = read('src/features/report-components/report-components.css');
  assert.ok(card.includes('{expanded && <WorkspaceDisclosureToggle className="server-card-toggle server-card-collapse-top'));
  assert.ok(card.indexOf('server-card-collapse-top') < card.indexOf('Clear report'));
  assert.ok(card.includes('title="" open={true} indicator="arrow"'));
  assert.ok(card.indexOf('className="server-card-collapse no-print"') > card.indexOf('<ServerTipCalculator'));
  assert.match(css, /server-card-collapse-top\.workspace-disclosure-toggle\s*\{[^}]*min-height: 44px/);
});
