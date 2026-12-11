import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const impacts = new Set(['none', 'patch', 'minor', 'major', 'release', 'promotion']);
const branches = new Set(['develop', 'staging', 'main']);

/** Read only explicit release-plan fields, not commented template examples. */
export function validatePrMetadata(body, base) {
  const clean = String(body ?? '').replace(/<!--[\s\S]*?-->/g, '');
  // Capture the release section up to the next level-two heading or EOF.
  const start = clean.match(/^## Release plan[ \t]*\r?$/m);
  const section = start ? clean.slice(start.index + start[0].length).split(/^## /m)[0] : '';
  const errors = [];
  if (!start) errors.push('Add a ## Release plan section.');
  const value = name => {
    const matches = [...section.matchAll(new RegExp('^\\s*- ' + name + ':[ \\t]*(.*?)\\s*$', 'gm'))];
    return matches.length === 1 ? matches[0][1].trim().replace(/^`([^`]+)`$/, '$1') : '';
  };
  const current = value('Current version');
  const target = value('Target version');
  const impact = value('Version impact');
  const branch = value('Target branch');
  const rollback = value('Rollback');
  if (!versionPattern.test(current)) errors.push('Current version must be a semantic version, e.g. 1.1.0.');
  if (!versionPattern.test(target)) errors.push('Target version must be a semantic version, e.g. 1.1.0.');
  if (!impacts.has(impact)) errors.push('Version impact must be none, patch, minor, major, release, or promotion.');
  if (!branches.has(branch) || branch !== base) errors.push('Target branch must match the PR destination.');
  if (!rollback || /^(?:n\/?a|tbd|todo|none|pending|-)$/i.test(rollback)) errors.push('Describe a concrete rollback action.');
  if (impact === 'none' && current !== target) errors.push('Version impact none requires the same current and target version.');
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  if (!pr) throw new Error('Pull request event required.');
  const errors = validatePrMetadata(pr.body, pr.base.ref);
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log('PR release metadata is complete.');
  }
}
