import { displayEnvironment, environmentLabel, buildLabel } from '@/lib/environment';

declare const __TIPOUT_VERSION__: string;
declare const __TIPOUT_REVISION__: string;

const environment = displayEnvironment(import.meta.env.BASE_URL);

export const BUILD_INFO = {
  environment,
  label: environmentLabel[environment],
  version: __TIPOUT_VERSION__,
  revision: __TIPOUT_REVISION__,
  shortLabel: buildLabel(__TIPOUT_VERSION__, __TIPOUT_REVISION__),
} as const;
