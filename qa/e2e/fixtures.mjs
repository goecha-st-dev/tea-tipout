import { newServiceState } from '../../src/lib/defaults.ts';

export const date = '2026-12-01';
export const directory = [
  { role: 'server', name: 'QA Server A' },
  { role: 'server', name: 'QA Server B' },
  { role: 'busser', name: 'QA Busser' },
  { role: 'host', name: 'QA Host' },
  { role: 'bartender', name: 'QA Bartender' },
  { role: 'runner', name: 'QA Runner' },
];

/** Empty synthetic draft with a synthetic directory. Starting a new service
 * through the UI carries that directory forward without exposing saved names. */
export async function seedEmptyService(page) {
  const state = { ...newServiceState(date), employeeDirectory: directory, employeeDirectoryPresetVersion: 1 };
  await page.addInitScript(state => {
    if (!sessionStorage.getItem('qa-initialized')) {
      localStorage.setItem('tea-tipout-mira-v1', JSON.stringify(state));
      sessionStorage.setItem('qa-initialized','1');
    }
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false });
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  }, state);
}
