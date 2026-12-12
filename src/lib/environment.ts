export type AppEnvironment = 'dev' | 'staging' | 'production' | 'local';

/** Preserve the existing storage namespace contract. Only named test paths receive suffixes. */
export function storageEnvironment(pathname: string): 'dev' | 'staging' | 'production' {
  const segment = pathname.split('/')[2];
  return segment === 'dev' || segment === 'staging' ? segment : 'production';
}

/** Identify deployed Pages environments from their base URL, not Vite's production mode. */
export function displayEnvironment(base: string): AppEnvironment {
  const normalized = base.replace(/\/+$/, '');
  if (normalized === '/tea-tipout/dev') return 'dev';
  if (normalized === '/tea-tipout/staging') return 'staging';
  if (normalized === '/tea-tipout') return 'production';
  return 'local';
}

export const environmentLabel: Record<AppEnvironment, string> = {
  dev: 'Develop',
  staging: 'Staging',
  production: 'Production',
  local: 'Local',
};

export function buildLabel(version: string, revision: string): string {
  const short = /^[a-f0-9]{40}$/i.test(revision) ? revision.slice(0, 8).toLowerCase() : 'local';
  return `v${version} · ${short}`;
}

/** SemVer-compatible build identity; does not bump the package or create tags. */
export function prereleaseBuildId(version: string, environment: AppEnvironment, revision: string): string {
  const sha = /^[a-f0-9]{40}$/i.test(revision) ? 'g' + revision.slice(0, 8).toLowerCase() : 'local';
  return environment === 'production' ? `${version}+${sha}` : `${version}-${environment}.${sha}`;
}
