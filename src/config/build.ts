import { displayEnvironment, environmentLabel, buildLabel, prereleaseBuildId } from '@/lib/environment';

declare const __TIPOUT_VERSION__: string;
declare const __TIPOUT_REVISION__: string;

const environment = displayEnvironment(import.meta.env.BASE_URL);

export const BUILD_INFO = {
  environment,
  label: environmentLabel[environment],
  version: __TIPOUT_VERSION__,
  revision: __TIPOUT_REVISION__,
  buildId: prereleaseBuildId(__TIPOUT_VERSION__, environment, __TIPOUT_REVISION__),
  shortLabel: buildLabel(__TIPOUT_VERSION__, __TIPOUT_REVISION__),
} as const;
