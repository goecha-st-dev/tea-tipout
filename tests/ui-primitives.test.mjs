import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('shadcn Base UI configuration and runtime are aligned with Lucide and the lockfile', () => {
  const config = JSON.parse(read('components.json'));
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(config.style, 'base-mira');
  assert.equal(config.iconLibrary, 'lucide');
  const version = pkg.dependencies['@base-ui/react'];
  assert.ok(version);
  assert.equal(lock.packages[''].dependencies['@base-ui/react'], version);
  assert.equal(lock.packages['node_modules/@base-ui/react'].version, version);
});

test('shared primitives supply dropdown, collapse and button behavior; feature components compose them', () => {
  assert.ok(read('src/components/ui/dropdown-menu.tsx').includes("from '@base-ui/react/menu'"));
  assert.ok(read('src/components/ui/collapsible.tsx').includes("from '@base-ui/react/collapsible'"));
  assert.ok(read('src/components/ui/button.tsx').includes("from '@base-ui/react/button'"));
  assert.ok(read('src/components/ui/field.tsx').includes('<NativeSelect'));
  const shared = read('src/components/ui/workspace-disclosure.tsx');
  assert.ok(shared.includes('<Collapsible '));
  assert.ok(shared.includes('<CollapsibleContent '));
  assert.match(shared, /printSafe \? \{ keepMounted: true, hidden: false \}/);
  for (const path of ['src/features/report-components/ServerReportCard.tsx','src/features/settlement-components/ServerSettlementCard.tsx']) {
    const source = read(path);
    assert.ok(source.includes('<WorkspaceDisclosureRoot '), path);
    assert.ok(source.includes('<WorkspaceDisclosurePanel printSafe'), path);
    assert.doesNotMatch(source, /from '@\/components\/ui\/collapsible'/);
  }
});
