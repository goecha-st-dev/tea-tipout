import { appendFile, readFile } from 'node:fs/promises';

const output = process.env.GITHUB_STEP_SUMMARY;
if (!output) throw new Error('GITHUB_STEP_SUMMARY is required.');
const projects = ['desktop-chromium', 'mobile-chromium', 'mobile-webkit'];
let report;
try {
  report = JSON.parse(await readFile(new URL('./results.json', import.meta.url), 'utf8'));
} catch {
  report = undefined;
}
const counts = Object.fromEntries(projects.map(name => [name, { passed: 0, failed: 0, skipped: 0 }]));
function visit(suite) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const count = counts[test.projectName];
      if (!count) continue;
      if (test.status === 'expected' && test.expectedStatus === 'passed' && test.results?.some(result => result.status === 'passed')) count.passed++;
      else if (test.status === 'skipped' || !test.results?.length) count.skipped++;
      else count.failed++;
    }
  }
  for (const child of suite.suites ?? []) visit(child);
}
for (const suite of report?.suites ?? []) visit(suite);
const sha = /^[a-f0-9]{40}$/.test(process.env.QA_COMMIT_SHA ?? '') ? process.env.QA_COMMIT_SHA : 'unavailable';
const status = process.env.QA_TEST_OUTCOME === 'success' ? 'Passed' : 'Not passed';
const artifact = (label, value) => /^https:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\/actions\/runs\/\d+\/artifacts\/\d+$/.test(value ?? '') ? '- ['+label+']('+value+')' : '- '+label+': not available';
const lines = [
  '## Synthetic service E2E',
  '',
  '**Result:** '+status,
  '',
  '**Tested commit:** `'+sha+'` (QA-only synthetic directory substitution)',
  '',
  '| Browser | Passed | Failed | Skipped |',
  '| --- | ---: | ---: | ---: |',
  ...projects.map(name => {
    const c=counts[name];
    return '| '+name+' | '+(report?c.passed:'—')+' | '+(report?c.failed:'—')+' | '+(report?c.skipped:'—')+' |';
  }),
  '',
  report ? 'Browser emulation only; physical iPhone acceptance is separate.' : 'No completed machine-readable test report was available. Inspect the job log.',
  '',
  '### Evidence (7-day retention)',
  '',
  artifact('HTML report ZIP',process.env.QA_HTML_URL),
  artifact('Screenshots, recordings and traces ZIP',process.env.QA_EVIDENCE_URL),
  '',
  'The summary can be read directly in GitHub on a phone. Opening extracted HTML, videos and traces on physical iPhone remains unverified.',
  '',
];
await appendFile(output, lines.join('\n')+'\n');
