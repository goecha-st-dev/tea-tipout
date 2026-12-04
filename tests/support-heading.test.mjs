import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('support tipout heading uses shared liquid chrome without a global apply action', () => {
  const staff = read('src/features/Staff.tsx');
  const theme = read('src/styles/desert-glass.css');
  const css = read('src/features/staff-components/staff-components.css');
  assert.doesNotMatch(staff, /Apply all|pendingRoles|const applyAll/);
  assert.match(staff, /<h2 className="support-workspace-heading">.*Support tipout<\/h2>/);
  assert.match(css, /\.support-workspace-heading\s*\{[^}]*align-items: center/);
  assert.ok(theme.includes('.support-workspace-heading { color: var(--tea-glass-outer-ink); }'));
  assert.ok(staff.includes('onApplyPercentage='));
  assert.ok(staff.includes('onResetPercentage='));
});
