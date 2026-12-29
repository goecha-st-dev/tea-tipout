import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('server reports share one connected workspace surface with settlement', () => {
  const reports = read('src/features/Reports.tsx');
  const layout = read('src/components/ui/workspace-grid.css');
  const theme = read('src/styles/desert-glass.css');
  assert.ok(reports.includes('id="server-report-list" className="server-report-group"'));
  assert.ok(reports.indexOf('className="server-report-group"') < reports.indexOf('className="server-board-heading"'));
  assert.ok(reports.indexOf('className="server-board-heading"') < reports.indexOf('<WorkspaceGrid columns="three" className="server-board" mobileSingle>'));
  assert.ok(layout.includes(':is(.server-report-group, .settlement-details-group)'));
  assert.ok(theme.includes(':is(.server-report-group, .settlement-details-group, .daily-roster)'));
  assert.ok(layout.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'));
  assert.ok(layout.includes('.workspace-grid-item[data-expanded="true"] { grid-column: 1 / -1; }'));
  assert.ok(reports.includes('<BulkDisclosureActions label="Server reports"'));
});

test('report header groups Add server and bulk arrows and aligns roster copy and counts', () => {
  const reports = read('src/features/Reports.tsx');
  const css = read('src/features/report-components/report-components.css');
  const disclosure = read('src/components/ui/workspace-disclosure.css');
  const controls = reports.slice(reports.indexOf('className="server-board-controls"'), reports.indexOf('<WorkspaceGrid columns="three"'));
  assert.ok(controls.indexOf('<EmployeeAddControl') < controls.indexOf('<BulkDisclosureActions label="Server reports"'));
  assert.match(controls, /<BulkDisclosureActions[\s\S]*?\/>\s*<\/div>/);
  assert.match(css, /\.server-report-group \.server-board-controls\s*\{[^}]*flex-wrap: nowrap/);
  assert.match(css, /\.daily-roster-heading > \.roster-summary\s*\{[^}]*calc\(var\(--report-header-icon-width\)/);
  assert.match(disclosure, /workspace-disclosure-copy > small\s*\{[^}]*justify-self: start/);
});

test('all three report headers use larger matching icons aligned to the title top', () => {
  const css = read('src/features/report-components/report-components.css');
  const disclosure = read('src/components/ui/workspace-disclosure.css');
  assert.ok(disclosure.includes('--report-header-icon-width: 24px'));
  assert.match(disclosure, /grid-template-columns: var\(--report-header-icon-width\) minmax\(0, 1fr\) auto;\s*align-items: start/);
  assert.match(disclosure, /workspace-disclosure-icon\s*\{[^}]*width: var\(--report-header-icon-width\);[^}]*align-self: start/);
  assert.match(css, /\.server-board-heading h2\s*\{[^}]*align-items: flex-start/);
  assert.match(css, /\.server-board-heading h2 > \.theme-section-icon\s*\{[^}]*width: var\(--report-header-icon-width\)/);
  assert.doesNotMatch(disclosure, /translateY\(-\.52rem\)/);
});

test('reports and support share category tiles with stable controlled panel IDs', () => {
  const reports = read('src/features/Reports.tsx');
  const staff = read('src/features/Staff.tsx');
  const navigation = read('src/components/ui/category-navigation.tsx');
  assert.match(reports, /const reportSections = \['employees', 'cocktails', 'reports'\] as const/);
  assert.match(reports, /<CategoryTabs categories=\{reportSections\}/);
  assert.match(staff, /<CategoryTabs categories=\{categories\}/);
  assert.match(navigation, /aria-pressed=\{active === category\} aria-controls=\{panelId\(category\)\}/);
  assert.match(reports, /<CategoryNavigation categories=\{reportSections\}/);
  assert.match(reports, /<EmployeesWorkedToday state=\{state\} onChange=\{onChange\}/);
  assert.equal(reports.match(/data-report-active=\{section === '/g)?.length, 3);
});

test('server selection uses stable IDs and opens the correct report without mutating names', () => {
  const reports = read('src/features/Reports.tsx');
  const css = read('src/features/report-components/report-components.css');
  assert.match(reports, /serverIds.includes\(selectedServerId\) \? selectedServerId : serverIds\[0\]/);
  assert.match(reports, /const selectReport = \(id: string\) => \{\s*setSelectedServerId\(id\);\s*setExpandedServerIds/);
  assert.match(reports, /mobileActive=\{activeServerId === server.id\}/);
  assert.match(reports, /setSelectedServerId\(location.serverId\)/);
  assert.match(reports, /setSection\('reports'\)/);
  assert.match(reports, /selectReport\(server.id\);/);
  assert.match(reports, /<CategoryNavigation categories=\{serverIds\}/);
  assert.match(css, /\.report-section-panel\[data-report-active="false"\] \{ display: none; \}/);
  assert.match(css, /@media print \{\s*\.report-section-panel \{ display: block !important; \}/);
});


test('support role and runner cards share a live pool summary above editing controls', () => {
  const role = read('src/features/staff-components/SupportRoleCard.tsx');
  const runner = read('src/features/staff-components/RunnerPoolCard.tsx');
  const summary = read('src/features/staff-components/SupportPayoutField.tsx');
  for (const source of [role, runner]) {
    assert.ok(source.indexOf('<SupportPoolSummary') > source.indexOf('className="support-live-header"'));
    assert.ok(source.indexOf('<SupportPoolSummary') < source.indexOf('<SupportRateEditor'));
    assert.match(source, /rate=\{effectivePercentage\}/);
  }
  assert.match(summary, /className="support-payout-footer" aria-live="polite" aria-atomic="true"/);
  assert.match(summary, /usd\(poolCents\)/);
  assert.match(runner, /poolCents=\{actual\+reserveCents\}/);
  assert.match(role, /poolCents=\{actualCents\+reserveCents\}/);
});

test('compact support keeps calculation details accessible, live tabs sticky and recipient controls in a grid', () => {
  const app = read('src/App.tsx');
  const staff = read('src/features/Staff.tsx');
  const runner = read('src/features/staff-components/RunnerPoolCard.tsx');
  const css = read('src/features/staff-components/staff-components.css');
  const grid = read('src/components/ui/workspace-grid.css');
  assert.match(app, /<WorkspaceDisclosure className="support-service-overview no-print"/);
  assert.match(staff, /currentSupportRate\(state, result, role\)/);
  assert.match(css, /\.support-workspace \.support-role-tabs \{ position:sticky; top:0;/);
  assert.match(runner, /<WorkspaceDisclosure className="runner-calculation-details"/);
  assert.match(runner, /runnerTeaPoolCents/);
  assert.match(runner, /runnerFoodPoolCents/);
  assert.match(runner, /<EditableWorkspaceGrid/);
  assert.match(grid, /grid-template-columns:var\(--editable-columns\)/);
  assert.match(grid, /min-height:44px; width:100%; font-size:16px/);
});


test('one compact workspace density applies to all workflow views through the existing component library', () => {
  const app = read('src/App.tsx');
  const grid = read('src/components/ui/workspace-grid.css');
  const runner = read('src/features/staff-components/RunnerPoolCard.tsx');
  const runnerCss = read('src/features/staff-components/runner-pool-card.css');
  const role = read('src/features/staff-components/SupportRoleCard.tsx');
  assert.match(app, /className="app-content compact-workspace"/);
  assert.match(grid, /--workspace-control:44px/);
  assert.match(grid, /--workspace-gap:\.25rem/);
  for (const view of ['report-workspace','support-workspace','settlement-workspace','settings-workspace','export-workspace']) assert.ok(grid.includes('.'+view));
  assert.match(grid, /font-size:16px/);
  assert.match(runner, /data-hour-entry=\{checked&&hours\}/);
  assert.match(runnerCss, /\[data-hour-entry="true"\] > \.field \{ grid-column:2; grid-row:1 \/ span 2;/);
  assert.match(role, /extra:bartenderOptions/);
  assert.match(role, /afterPayout: divideByHours \?/);
  assert.match(role, /layout=\{bartenderOptions && divideByHours/);
  assert.match(grid, /@container \(max-width: 360px\)/);
  assert.match(runner, /supportEmployeeColumns/);
  assert.match(runner, /<SupportRateEditor/);
  assert.doesNotMatch(grid, /max-height:\s*\d+(?:d|s)?vh/);
});


test('server sales, tips and support payout use the shared metric grid without crowding the title', () => {
  const card = read('src/features/settlement-components/ServerSettlementCard.tsx');
  const css = read('src/features/settlement-components/service-totals.css');
  const labels = ['Gst', 'Net sales', 'Card tips', 'Total tipout'];
  const positions = labels.map(label => card.indexOf('<Metric label="' + label + '"'));
  assert.ok(positions.every((position,index) => position > card.indexOf('className="settlement-server-figures"') && (!index || position > positions[index-1])));
  assert.ok(card.includes('<Metric label="Net sales" value={usd(server.salesCents)} />'));
  assert.ok(card.includes('title={server.name} open={expanded}'));
  assert.match(css, /\.settlement-server-figures \{\s*display: grid;\s*grid-template-columns: max-content minmax\(0, 1fr\) minmax\(max-content, 1\.5fr\) minmax\(0, 1fr\)/);
  assert.match(css, /\.settlement-server-figures > \.metric \{[^}]*text-align: left;/);
  assert.match(card, /valueSuffix=\{grossRate.endsWith/);
});


test('support roles share the same editable column factory, track and high contrast glass', () => {
  const grid = read('src/components/ui/workspace-grid.tsx');
  const css = read('src/components/ui/workspace-grid.css');
  const role = read('src/features/staff-components/SupportRoleCard.tsx');
  const runner = read('src/features/staff-components/RunnerPoolCard.tsx');
  const columns = read('src/features/staff-components/SupportPayoutField.tsx');
  const theme = read('src/styles/desert-glass.css');
  for(const source of [role,runner]) {
    assert.match(source,/supportEmployeeColumns\(/);
    assert.match(source,/<EditableWorkspaceGrid/);
    assert.doesNotMatch(source,/staff-fields|runner-person-main/);
  }
  assert.match(grid,/columns\.map\(column => column\.width\)/);
  assert.match(grid,/columns\.map\(column => <span/);
  assert.match(grid,/columns\.map\(column => <div/);
  assert.match(grid,/<EditableGridRow key=\{item.id\}/);
  assert.match(columns,/key:'name'[\s\S]*\.\.\.extra,[\s\S]*key:'payout'[\s\S]*key:'remove'/);
  assert.match(css,/\.editable-grid-track \{ display:grid; grid-template-columns:var\(--editable-columns\)/);
  assert.match(theme,/--tea-grid-ink: #ffffff/);
  assert.match(theme,/--tea-grid-rim: inset/);
});


test('miscellaneous payouts reuse the editable grid and preserve all calculation inputs', () => {
  const misc = read('src/features/report-components/MiscTipoutGrid.tsx');
  assert.match(misc, /<EditableWorkspaceGrid items=\{items\} columns=\{columns\}/);
  assert.match(misc, /shares\.get\(item.id\)/);
  assert.match(misc, /<output className="editable-grid-output"/);
  for (const field of ['amount','percentage','quantity','unitAmount']) assert.ok(misc.includes("miscFieldId(item.id,'"+field+"')"));
  for (const operation of ['editMiscTipout','joinMiscSplit','leaveMiscSplit','removeMiscTipout']) assert.ok(misc.includes(operation+'('));
  assert.doesNotMatch(misc, /misc-tipout-identity|misc-tipout-total/);
});

test('editable employee rows host field descriptions outside narrow input cells', () => {
  const grid=read('src/components/ui/workspace-grid.tsx');
  const field=read('src/components/ui/field.tsx');
  const css=read('src/components/ui/workspace-grid.css');
  assert.match(grid,/FieldHintTargetContext.Provider value=\{hintTarget\}/);
  assert.match(grid,/className="editable-grid-row-hints" ref=\{setHintTarget\}/);
  assert.match(field,/createPortal\(description, hintTarget\)/);
  assert.match(field,/id=\{\x60\$\{id\}-hint\x60\}/);
  assert.match(css,/\.editable-grid-row-hints:empty \{ display:none; \}/);
});

test('custom report, receipt and roster disclosures compose shared root and panel without changing lifecycle', () => {
  const shared=read('src/components/ui/workspace-disclosure.tsx');
  const roster=read('src/features/report-components/EmployeesWorkedToday.tsx');
  const report=read('src/features/report-components/ServerReportCard.tsx');
  const receipt=read('src/features/settlement-components/ServerSettlementCard.tsx');
  for(const source of [roster,report,receipt]) {
    assert.match(source,/<WorkspaceDisclosureRoot/);
    assert.match(source,/<WorkspaceDisclosurePanel/);
    assert.doesNotMatch(source,/from '@\/components\/ui\/collapsible'/);
  }
  assert.match(shared,/printSafe \? \{ keepMounted: true, hidden: false \}/);
  assert.match(shared,/if \(next !== open\) onToggle\(\)/);
  assert.match(report,/<WorkspaceDisclosurePanel printSafe/);
  assert.match(receipt,/<WorkspaceDisclosurePanel printSafe/);
  assert.doesNotMatch(roster,/<WorkspaceDisclosurePanel printSafe/);
  assert.match(roster,/<WorkspaceDisclosureHeader className="roster-section-heading">/);
  assert.match(roster,/<WorkspaceDisclosureToggle title=\{title\(role\)\}/);
});
