import { writeFile } from 'node:fs/promises';
import { newServiceState } from '../src/lib/defaults.ts';
import { syntheticDirectory } from './synthetic-directory.mjs';

const state = {
  ...newServiceState('2026-12-01'),
  employeeDirectory: syntheticDirectory,
  employeeDirectoryPresetVersion: 1,
};
await writeFile(new URL('./synthetic-service.json', import.meta.url), JSON.stringify(state));
console.log('Synthetic empty service fixture generated with native Node TypeScript support.');
