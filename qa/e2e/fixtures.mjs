import { readFile } from 'node:fs/promises';

export const date = '2026-12-01';
export { syntheticDirectory as directory } from '../synthetic-directory.mjs';
import { syntheticDirectory as directory } from '../synthetic-directory.mjs';

/** Empty synthetic draft with a synthetic directory. Starting a new service
 * through the UI carries that directory forward without exposing saved names. */
export async function seedEmptyService(page) {
  const state = JSON.parse(await readFile(new URL('../synthetic-service.json', import.meta.url), 'utf8'));
  await page.addInitScript(state => {
    if (!sessionStorage.getItem('qa-initialized')) {
      localStorage.setItem('tea-tipout-mira-v1', JSON.stringify(state));
      sessionStorage.setItem('qa-initialized','1');
    }
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false });
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  }, state);
}
