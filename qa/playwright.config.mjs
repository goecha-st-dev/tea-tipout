import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const qaRoot = resolve(repoRoot, 'qa');
export default defineConfig({
  testDir: resolve(qaRoot, 'e2e'),
  outputDir: resolve(qaRoot, 'test-results'),
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    ['list'],
    ['json', { outputFile: resolve(qaRoot, 'results.json') }],
    ['html', { outputFolder: resolve(qaRoot, 'playwright-report'), open: 'never' }],
  ],
  metadata: { commit: process.env.QA_COMMIT_SHA ?? 'local', environment: 'local preview / synthetic only' },
  use: {
    baseURL: 'http://127.0.0.1:4174',
    acceptDownloads: true,
    screenshot: 'on',
    video: 'on',
    trace: { mode: 'on', sources: false },
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4174 --strictPort',
    cwd: repoRoot,
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
