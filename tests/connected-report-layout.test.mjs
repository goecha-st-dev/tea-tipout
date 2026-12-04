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
