import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const reports = read('src/features/Reports.tsx');
const catalog = read('src/features/report-components/CocktailCatalog.tsx');
const css = read('src/features/report-components/report-components.css');
test('cocktail reference uses the live catalog, shared disclosure and separate edit action', () => {
  assert.ok(reports.includes('<WorkspaceDisclosure id="cocktail-catalog"'));
  assert.ok(reports.includes("useState<'closed' | 'view' | 'edit'>('closed')"));
  assert.match(reports, /if \(location\.catalog\) \{\s*setSection\('cocktails'\);\s*setCatalogMode\('edit'\)/);
  assert.ok(reports.includes('<CocktailCatalogSummary drinks={state.drinks} />'));
  assert.ok(reports.includes('Edit excluded cocktails'));
  assert.ok(catalog.includes('drinks.map'));
  assert.ok(catalog.includes('priceLabel(drink.price)'));
  assert.ok(css.includes('grid-template-columns: minmax(0,1fr) auto'));
});
test('bulk actions remain inside the report header and share a single control surface', () => {
  const header = reports.slice(reports.indexOf('className="server-board-heading"'), reports.indexOf('className="server-board-empty"'));
  assert.ok(header.includes('<BulkDisclosureActions'));
  assert.ok(!reports.includes('className="server-report-bulk"'));
  const bulk = read('src/components/ui/bulk-disclosure-actions.tsx');
  assert.ok(bulk.includes('Expand all'));
  assert.ok(bulk.includes('Collapse all'));
});
