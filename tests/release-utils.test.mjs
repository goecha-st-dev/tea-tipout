import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion, parseStableVersion, assertPackageVersions, releaseNotes, extractReleaseNotes } from '../scripts/release-utils.mjs';
test('semantic bumps reset lower version components',()=>{
  assert.equal(nextVersion('1.1.0','patch'),'1.1.1');
  assert.equal(nextVersion('1.1.9','minor'),'1.2.0');
  assert.equal(nextVersion('1.9.9','major'),'2.0.0');
  assert.throws(()=>nextVersion('1.1.0','promotion'));
  for(const v of ['01.1.0','1.1.0-rc.1','v1.1.0','1.1','1.1.0+build']) assert.throws(()=>parseStableVersion(v));
});
test('package and lockfile must agree',()=>{
  const lock={version:'1.1.0',packages:{'':{version:'1.1.0'}}};
  assert.equal(assertPackageVersions({version:'1.1.0'},lock),'1.1.0');
  assert.throws(()=>assertPackageVersions({version:'1.2.0'},lock));
  assert.throws(()=>assertPackageVersions({version:'1.1.0'},{...lock,packages:{}}));
});
test('group conventional commits and require exactly one release entry',()=>{
  const notes=releaseNotes('1.1.1',['feat(ui): add view','fix(report): reconcile','fix(report): reconcile','chore(release): bump','Merge branch x']);
  assert.match(notes,/### Features/);assert.match(notes,/### Fixes/);
  assert.equal(notes.match(/fix\(report\)/g).length,1);
  assert.doesNotMatch(notes,/Merge branch|chore\(release\)/);
  assert.match(extractReleaseNotes('# Changelog\n'+notes+'\n## 1.1.0\nOld notes','1.1.1'),/reconcile/);
  assert.throws(()=>extractReleaseNotes(notes,'1.2.0'));
  assert.throws(()=>extractReleaseNotes(notes+'\n'+notes,'1.1.1'));
});

import { prereleaseBuildId } from '../src/lib/environment.ts';
import { readFileSync } from 'node:fs';
test('build IDs distinguish local, develop, staging and production without version bumps',()=>{
  const sha='1234567890abcdef1234567890abcdef12345678';
  assert.equal(prereleaseBuildId('1.1.0','dev',sha),'1.1.0-dev.g12345678');
  assert.equal(prereleaseBuildId('1.1.0','staging',sha),'1.1.0-staging.g12345678');
  assert.equal(prereleaseBuildId('1.1.0','production',sha),'1.1.0+g12345678');
  assert.equal(prereleaseBuildId('1.1.0','local',''),'1.1.0-local.local');
});
test('publication is manual, main-only and uses immutable tag creation',()=>{
  const workflow=readFileSync(new URL('../.github/workflows/publish-release.yml',import.meta.url),'utf8');
  assert.match(workflow,/workflow_dispatch:/);
  assert.doesNotMatch(workflow,/^  push:|^  pull_request:/m);
  assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
  assert.match(workflow,/test "\$EXPECTED_REVISION" = "\$GITHUB_SHA"/);
  assert.match(workflow,/for workflow in ci\.yml deploy-pages\.yml/);
  assert.match(workflow,/gh api --method POST .*\/git\/refs/);
  assert.match(workflow,/gh release create .*--verify-tag/);
  assert.doesNotMatch(workflow,/--force|--clobber/);
});
