// Managed file. Edit it in sirloinbh/project-standards templates/e2e/
import { defineConfig } from '@playwright/test';

// Browser checks need a dedicated, migrated test database (never the personal DB).
const database = process.env.E2E_DATABASE_URL ?? process.env.TEST_DATABASE_URL;
if (!database)
  throw new Error(
    'Set E2E_DATABASE_URL or TEST_DATABASE_URL to a test DB prepared with db:migrate.',
  );
// e2e ports come from the central registry (slot 13, ADR-0006), apart from the dev servers.
const apiPort = 3213;
const webPort = 5313;
// Screenshot comparison runs only in the pinned Playwright container (E2E_VISUAL=1), with its
// bundled Chromium; elsewhere the installed Chrome is used.
const visual = !!process.env.E2E_VISUAL;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // One baseline set made in Linux, so no platform suffix in the file name.
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  // CI never writes baselines; a missing or changed one fails.
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css' } },
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    // The installed Chrome is used outside the container; no browser download is needed.
    channel: visual ? undefined : 'chrome',
    timezoneId: 'Asia/Seoul',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  // Specs run in a desktop project; features.mobileE2e in the central registry adds a phone-sized touch project (#1349, #1424).
  // With e2e/support/overflow.ts a page that scrolls sideways fails there. The phone project skips screenshot comparison.
  projects: [
    { name: 'desktop' },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }, ignoreSnapshots: true },
  ],
  webServer: [
    {
      command: 'npx --no-install tsx backend/src/server.ts',
      url: `http://127.0.0.1:${apiPort}/api/health`,
      // The e2e API runs without the shared sign-in. The mode is explicit (#667): without AUTH_INTERNAL_URL
      // the server refuses to start unless AUTH_DISABLED=1 (or NODE_ENV=development|test) says it is local.
      env: { DATABASE_URL: database, PORT: String(apiPort), TZ: 'Asia/Seoul', AUTH_DISABLED: '1' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev -w frontend -- --port ${webPort} --strictPort`,
      url: `http://127.0.0.1:${webPort}`,
      env: { API_PROXY_TARGET: `http://127.0.0.1:${apiPort}` },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
