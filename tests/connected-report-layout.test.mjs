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
  assert.ok(reports.indexOf('className="server-board-heading"') < reports.indexOf('<WorkspaceGrid columns="three" className="server-board">'));
  assert.ok(layout.includes(':is(.server-report-group, .settlement-details-group)'));
  assert.ok(theme.includes(':is(.server-report-group, .settlement-details-group, .daily-roster)'));
  assert.ok(layout.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'));
  assert.ok(layout.includes('.workspace-grid-item[data-expanded="true"] { grid-column: 1 / -1; }'));
  assert.ok(reports.includes('<BulkDisclosureActions label="Server reports"'));
});
