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
  assert.ok(card.includes('<CollapsibleContent keepMounted hidden={false}'));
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
