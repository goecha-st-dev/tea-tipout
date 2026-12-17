import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('working role menu renders a visible leading checkbox for every item', () => {
  const menu = read('src/components/ui/dropdown-menu.tsx');
  const css = read('src/components/ui/dropdown-menu.css');
  assert.ok(menu.includes('className="dropdown-menu-checkbox-box" aria-hidden="true"'));
  assert.ok(menu.indexOf('className="dropdown-menu-checkbox-box"') < menu.indexOf('<span>{children}</span>'));
  assert.ok(menu.includes('<MenuPrimitive.CheckboxItemIndicator>'));
  assert.ok(css.includes('.dropdown-menu-checkbox-item[data-checked] .dropdown-menu-checkbox-box'));
});

test('settlement sections share a parent and receipt bulk actions sit in their disclosure header', () => {
  const view = read('src/features/Results.tsx');
  const card = read('src/features/settlement-components/ServerSettlementCard.tsx');
  assert.ok(view.includes('<section className="settlement-details-group"'));
  assert.ok(view.includes('action={expandedSections.has(\'checkouts\') && <BulkDisclosureActions'));
  assert.ok(!view.includes('Tipouts by server'));
  assert.ok(card.includes('title={server.name} open={expanded}'));
  assert.ok(card.includes('<WorkspaceDisclosurePanel printSafe'));
  assert.ok(card.includes('className="settlement-print-title"'));
});

test('global bulk actions use the same scope as their expand and collapse callbacks', () => {
  const view = read('src/features/Results.tsx');
  assert.ok(view.includes('nestedDisclosureScope<string, string>(sectionIds, expandedSections, \'checkouts\', serverIds, expandedServerIds)'));
  assert.ok(view.includes('ids={detailScope.ids} expanded={detailScope.expanded}'));
});

test('bulk disclosure actions use distinct directional Lucide icons with accessible names', () => {
  const actions = read('src/components/ui/bulk-disclosure-actions.tsx');
  assert.match(actions, /onClick=\{onExpandAll\}>\s*<ChevronsDown\b/);
  assert.match(actions, /onClick=\{onCloseAll\}>\s*<ChevronsUp\b/);
  assert.ok(actions.includes('title="Expand all"'));
  assert.ok(actions.includes('title="Collapse all"'));
  assert.doesNotMatch(actions, /ChevronsUpDown|ChevronsDownUp/);
});

test('individual tipout sheets show a Details label alongside the shared disclosure chevron', () => {
  const card = read('src/features/settlement-components/ServerSettlementCard.tsx');
  const shared = read('src/components/ui/workspace-disclosure.tsx');
  assert.ok(card.includes('toggleText="Details"'));
  assert.ok(shared.includes('className="workspace-disclosure-action"'));
  assert.ok(shared.includes('{toggleText}<ChevronDown'));
});

test('settlement initializes every section and receipt as expanded without resetting user toggles on render', () => {
  const view = read('src/features/Results.tsx');
  assert.ok(view.includes('useState<ReadonlySet<string>>(() => new Set(result.servers.map(server => server.id)))'));
  assert.ok(view.includes('useState<ReadonlySet<string>>(() => new Set(sectionIds))'));
  assert.ok(view.includes('onCloseAll={() => { setExpandedSections(new Set()); setExpandedServerIds(new Set()); }}'));
  assert.ok(view.includes('onToggle={() => setExpandedServerIds(current => toggleDisclosure(current, server.id))}'));
});

test('save follows review while print and export remain available at the top', () => {
  const view = read('src/features/Results.tsx');
  assert.ok(view.indexOf('Save settlement</Button>') > view.indexOf('title="Full daily report"'));
  assert.ok(view.indexOf('Print / PDF') < view.indexOf('className="settlement-details-group"'));
  assert.ok(view.indexOf('Share / Export') < view.indexOf('className="settlement-details-group"'));
  assert.equal(view.match(/Save settlement<\/Button>/g)?.length, 1);
});

test('server receipts contain their own totals and transfers without duplicate take-home or empty incoming rows', () => {
  const view = read('src/features/Results.tsx');
  const card = read('src/features/settlement-components/ServerSettlementCard.tsx');
  assert.ok(!view.includes('title="Server totals & transfers"'));
  assert.ok(view.includes('serverTransferDetails(result.transfers, server.id)'));
  assert.ok(view.includes("const sectionIds = ['checkouts', 'payouts', 'daily']"));
  assert.ok(card.includes('{!expanded && <div className="settlement-server-summary">'));
  assert.ok(card.includes('aria-label="Server take-home"'));
  assert.doesNotMatch(card,/settlement-transfer-group|Server totals &amp; transfers|Transfer to/);
  assert.ok(card.includes('{incoming.length > 0 && <>'));
  assert.ok(card.indexOf('incoming.length > 0') < card.indexOf('Receive from'));
  assert.ok(card.indexOf('Receive from') < card.indexOf('label="Actual take-home" amountCents={server.takeHomeCents} emphasis'));
  assert.ok(view.includes('amountCents={result.totals.serverPoolCents}'));
});

test('balanced status and save feedback are in the final save panel, not the export toolbar', () => {
  const view=read('src/features/Results.tsx');
  const footer=view.indexOf('className="settlement-toolbar settlement-save-footer no-print"');
  assert.ok(footer>view.indexOf('title="Full daily report"'));
  assert.ok(view.indexOf('Balanced settlement')>footer);
  assert.ok(view.indexOf('Balanced settlement')<view.indexOf('Save settlement</Button>'));
  assert.ok(view.indexOf('<SaveCelebration')>footer);
  assert.equal(view.match(/Balanced settlement/g)?.length,1);
});
test('duplicate-name instruction banner is removed but roster identification and input validation remain',()=>{
  const app=read('src/App.tsx');
  const notices=read('src/components/ServiceNotices.tsx');
  const roster=read('src/features/report-components/EmployeesWorkedToday.tsx');
  const names=read('src/lib/employee-names.ts');
  assert.doesNotMatch(app,/duplicateNames=/);
  assert.doesNotMatch(notices,/duplicateNames|Check the roster|Same-name employees are allowed/);
  assert.ok(notices.includes('issues.length > 0'));
  assert.ok(notices.includes('storageFailed'));
  assert.ok(roster.includes('Possible duplicate name'));
  assert.ok(names.includes('duplicateDisplayNames'));
});

test('settlement removes the instructional banner and centers the final save button', () => {
  const view = read('src/features/Results.tsx');
  const css = read('src/features/settlement-components/service-totals.css');
  assert.doesNotMatch(view, /settlement-instruction|The app does not move money/);
  assert.match(css, /\.settlement-toolbar\.settlement-save-footer\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.settlement-save-footer > \.ui-button\s*\{[^}]*justify-self: center/);
});
test('settlement disclosures have roomy mobile triggers and themed daily report sections', () => {
  const css = read('src/features/settlement-components/service-totals.css');
  const theme = read('src/styles/desert-glass.css');
  assert.match(css, /workspace-disclosure-header > \.workspace-disclosure-toggle\s*\{[^}]*min-height: 64px/);
  assert.match(css, /workspace-disclosure-header\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(theme, /\.settlement-workspace \.settlement-detail-report \.daily-total-section\s*\{[^}]*var\(--tea-glass-control\)/);
});


test('support receipt displays one aligned row per payment with a four-column total', () => {
  const card = read('src/features/settlement-components/ServerSettlementCard.tsx');
  const grid = read('src/components/ui/workspace-grid.css');
  const table = card.slice(card.indexOf('<table className="workspace-table workspace-table--content-fit"'),card.indexOf('</table>'));
  for (const label of ['Name','Role','Outlet','Amount']) assert.match(table, new RegExp('scope="col"[^>]*>'+label+'<'));
  assert.match(table, /assignments\.map\(assignment =>/);
  assert.match(table, /outletFor\(assignment\.employeeId\) \|\| 'Not selected'/);
  assert.match(table, /−\{usd\(assignment\.cents\)\}/);
  assert.match(table, /colSpan=\{3\}>Total outgoing tipouts/);
  assert.match(table, /usd\(totals\.outgoingCents\)/);
  assert.match(table, /outgoing\.map\(transfer =>/);
  assert.match(table, /nameFor\(transfer\.toId\)/);
  assert.match(table, />Server<\/td>/);
  assert.doesNotMatch(table, /incoming\.map/);
  assert.match(table, /colSpan=\{4\} className="settlement-receipt-empty"/);
  assert.match(grid, /\.workspace-table \.workspace-table-amount \{ text-align:right; white-space:nowrap;/);
});

test('receipt columns reserve baseline widths even for empty payments and allow content growth', () => {
  const card=read('src/features/settlement-components/ServerSettlementCard.tsx');
  const css=read('src/components/ui/workspace-grid.css');
  assert.match(card,/className="workspace-table workspace-table--content-fit"/);
  assert.match(card,/className="workspace-table-name"/);
  assert.match(card,/className="workspace-table-role"/);
  assert.match(card,/className="workspace-table-outlet"/);
  assert.doesNotMatch(css,/workspace-table--content-fit[^\n]*width:1%;/);
  assert.match(css,/workspace-table--content-fit thead th \{ white-space:nowrap; overflow-wrap:normal;/);
  for (let n=1;n<=4;n++) assert.match(css,new RegExp('thead th:nth-child\\('+n+'\\) \\{ width:[0-9]+%; min-width:[0-9.]+rem;'));
  assert.match(css,/table-layout:auto;/);
  assert.match(css,/workspace-table--content-fit \.workspace-table-role \{ white-space:nowrap; overflow-wrap:normal;/);
  assert.doesNotMatch(css,/workspace-table--content-fit \.workspace-table-name \{ max-width:min\(/);
});
