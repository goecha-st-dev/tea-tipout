import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const reports = readFileSync(new URL('../src/features/Reports.tsx', import.meta.url), 'utf8');
const catalog = readFileSync(new URL('../src/features/report-components/CocktailCatalog.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/features/report-components/report-components.css', import.meta.url), 'utf8');
test('collapsed cocktail summary uses the live drink catalog and retains edit access', () => {
  assert.match(reports, /<CocktailCatalogSummary drinks=\{state.drinks\} \/>/);
  assert.match(catalog, /drinks.slice\(0, 4\).map/);
  assert.match(catalog, /priceLabel\(drink.price\)/);
  assert.match(catalog, /drinks.length - 4/);
  assert.match(css, /\.cocktail-catalog-details\[open\] \.cocktail-catalog-preview \{ display: none; \}/);
  assert.match(reports, /<CocktailCatalog\s+drinks=\{state.drinks\}/);
});
