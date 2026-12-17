import assert from 'node:assert/strict';
import { ESLint } from 'eslint';
const eslint = new ESLint({ overrideConfigFile: 'eslint.config.mjs' });
const cases = [
  { file: 'src/qa-lint-probe.tsx', source: "import { useState } from 'react'; function Employee({ role }: { role: string }) { return <span>{role}</span>; } export function Probe() { const [value] = useState('ok'); return <Employee role={value} />; }", expect: [] },
  { file: 'src/qa-lint-probe.tsx', source: "import { useState } from 'react'; export function Probe({ active }: { active: boolean }) { if (active) { useState(0); } return <div />; }", expect: ['react-hooks/rules-of-hooks'] },
  { file: 'src/qa-lint-probe.tsx', source: "export function Probe() { return <div role='not-a-real-aria-role' />; }", expect: ['jsx-a11y/aria-role'] },
  { file: 'src/qa-lint-probe.ts', source: "export const value: number = 1;", expect: [] },
  { file: 'src/qa-lint-probe.d.ts', source: "declare global { interface QALintProbe { id: string } } export {};", expect: [] },
  { file: 'qa/qa-lint-probe.mjs', source: "console.log(process.version);", expect: [] },
  { file: 'qa/qa-lint-probe.mjs', source: "console.log(missingDiagnosticVariable);", expect: ['no-undef'] },
];
for (const {file,source,expect} of cases) {
  const results = await eslint.lintText(source, { filePath: file });
  const messages = results.flatMap(result => result.messages);
  assert.ok(messages.every(message => !message.fatal && message.ruleId), JSON.stringify(messages));
  assert.deepEqual([...new Set(messages.map(message => message.ruleId))].sort(), expect.sort(), file + ': ' + JSON.stringify(messages));
  console.log('PASS', file, expect.join(', ') || 'valid');
}
