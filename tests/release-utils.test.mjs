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
