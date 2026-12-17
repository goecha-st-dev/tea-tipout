const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function parseStableVersion(version) {
  if (!stableVersion.test(version)) throw new Error('Expected a stable semantic version (major.minor.patch).');
  const parts = version.split('.').map(Number);
  if (!parts.every(Number.isSafeInteger)) throw new Error('Version is outside the safe integer range.');
  return parts;
}

export function nextVersion(current, impact) {
  const parts = parseStableVersion(current);
  const index = ['major','minor','patch'].indexOf(impact);
  if (index < 0) throw new Error('Choose major, minor or patch.');
  parts[index]++;
  if (!Number.isSafeInteger(parts[index])) throw new Error('Version overflow.');
  for (let i=index+1;i<3;i++) parts[i]=0;
  return parts.join('.');
}

export function assertPackageVersions(pkg, lock) {
  parseStableVersion(pkg.version);
  if (pkg.version !== lock.version || pkg.version !== lock.packages?.['']?.version) {
    throw new Error('Package and lockfile versions do not agree.');
  }
  return pkg.version;
}

export function releaseNotes(version, subjects) {
  parseStableVersion(version);
  const groups = { Features: [], Fixes: [], 'Other changes': [] };
  for (const subject of new Set(subjects)) {
    if (!/^(?:feat|fix|perf|refactor|docs|test|ci|build|chore)(?:\([^)]*\))?!?:\s+\S/.test(subject) || /^chore\(release\):/.test(subject)) continue;
    const group = subject.startsWith('feat') ? 'Features' : /^(fix|perf)/.test(subject) ? 'Fixes' : 'Other changes';
    // Treat history as text; remove HTML and Markdown link injection.
    const safe = subject.replace(/[<>\[\]@]/g,'').replace(/\s+/g,' ').trim();
    groups[group].push('- ' + safe);
  }
  return ['## ' + version, '', ...Object.entries(groups).filter(([,items])=>items.length).flatMap(([name,items])=>['### '+name,'',...items,'']), ...(!Object.values(groups).some(items=>items.length)?['- Reviewed changes since the selected baseline.','']:[])].join('\n');
}

export function extractReleaseNotes(changelog, version) {
  parseStableVersion(version);
  const lines = changelog.split(/\r?\n/);
  const start = lines.indexOf('## ' + version);
  if (start < 0 || lines.lastIndexOf('## ' + version) !== start) throw new Error('Exactly one matching release changelog entry is required.');
  const end = lines.findIndex((line,index)=>index>start && line.startsWith('## '));
  const notes = lines.slice(start+1,end<0?undefined:end).join('\n').trim();
  if (!notes) throw new Error('Release notes are empty.');
  return notes + '\n';
}
