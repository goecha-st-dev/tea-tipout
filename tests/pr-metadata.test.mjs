import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePrMetadata } from '../scripts/check-pr-metadata.mjs';

const valid = `## Summary
Example
## Release plan
- Current version: 1.1.0
- Target version: 1.1.0
- Version impact: none
- Target branch: \`develop\`
- Rollback: Revert this PR through a reviewed pull request.
## Notes
No bump.
`;
test('accepts complete metadata with unchanged version for internal work', () => {
  assert.deepEqual(validatePrMetadata(valid, 'develop'), []);
});
test('accepts semantic release target and promotion to staging', () => {
  assert.deepEqual(validatePrMetadata(valid.replace('Target version: 1.1.0','Target version: 1.2.0-rc.1').replace('Version impact: none','Version impact: promotion').replace('develop','staging'), 'staging'), []);
});
test('rejects absent, duplicate, mismatched and placeholder values', () => {
  assert.ok(validatePrMetadata('', 'develop').length >= 5);
  assert.ok(validatePrMetadata(valid.replace('Version impact: none','Version impact: TBD'), 'develop').some(x=>x.startsWith('Version impact')));
  assert.ok(validatePrMetadata(valid, 'main').some(x=>x.startsWith('Target branch')));
  assert.ok(validatePrMetadata(valid.replace('Rollback: Revert this PR through a reviewed pull request.','Rollback: TBD'), 'develop').some(x=>x.includes('rollback')));
  assert.ok(validatePrMetadata(valid.replace('Current version: 1.1.0','Current version: 1.1.0\n- Current version: 1.1.0'), 'develop').some(x=>x.startsWith('Current version')));
  assert.ok(validatePrMetadata(valid.replace('Target version: 1.1.0','Target version: 2.0.0'), 'develop').some(x=>x.includes('same current')));
  assert.ok(validatePrMetadata(valid.replace('Current version: 1.1.0','Current version: 01.1.0'), 'develop').some(x=>x.startsWith('Current version')));
  assert.ok(validatePrMetadata(valid.replace('Version impact: none','<!-- - Version impact: none -->'), 'develop').some(x=>x.startsWith('Version impact')));
});
