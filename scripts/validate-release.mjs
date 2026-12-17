import { readFileSync, writeFileSync } from 'node:fs';
import { assertPackageVersions, extractReleaseNotes } from './release-utils.mjs';

const [expected, output] = process.argv.slice(2);
const version = assertPackageVersions(JSON.parse(readFileSync('package.json','utf8')), JSON.parse(readFileSync('package-lock.json','utf8')));
if (expected !== version) throw new Error('Requested release does not match the checked-out package version.');
const notes = extractReleaseNotes(readFileSync('CHANGELOG.md','utf8'),version);
if (output) writeFileSync(output,notes);
console.log('Release package and changelog validated: v'+version);
