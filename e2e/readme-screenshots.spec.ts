// Managed file. Edit it in sirloinbh/project-standards templates/screenshots/e2e/ (#1304).
// Takes the README screenshots: the screens listed in the app's e2e/readme-screenshots.config.ts, desktop and phone, light and dark,
// into docs/screenshots/. It runs only when README_SCREENSHOTS=1 (the scheduled `screenshots` workflow sets it), and only against a
// test database (its name ends in `_test`), so a screenshot can show nothing but the data the config's `seed` creates.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { type APIRequestContext, type Page, test } from '@playwright/test';

export type ReadmeScreen = {
  /** File name part: `<name>-<device>-<scheme>.png`. */
  name: string;
  path: string;
};

export type ReadmeScreenshotConfig = {
  screens: ReadmeScreen[];
  /** Creates the sample data through the app's API (`request` has the web `baseURL`, so `/api/...` works). Fake data only. */
  seed?: (request: APIRequestContext) => Promise<void>;
  /** Opens one screen. Default: `page.goto(path)` and wait for the network to go quiet. An app with fixed e2e fixtures (mocked API routes, a fixed clock) opens its screens through them here. */
  open?: (page: Page, path: string) => Promise<void>;
  /** Color schemes to shoot. Default both; an app that renders dark only lists `['dark']`. */
  schemes?: ('light' | 'dark')[];
};

const OUT_DIR = 'docs/screenshots';
const DEVICES = [
  { name: 'desktop', viewport: { width: 1280, height: 800 }, hasTouch: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, hasTouch: true },
] as const;

test.skip(
  process.env.README_SCREENSHOTS !== '1',
  'Set README_SCREENSHOTS=1 to take the README screenshots (#1304)',
);

test('README screenshots', async ({ browser, baseURL, request }) => {
  const database = process.env.E2E_DATABASE_URL ?? process.env.TEST_DATABASE_URL ?? '';
  if (!/_test(?:\?.*)?$/.test(database))
    throw new Error(
      'README screenshots run only against a test database whose name ends in _test.',
    );
  const configFile: string = './readme-screenshots.config.js';
  // Playwright loads a TypeScript config as CommonJS in some apps, which wraps the default export once more (`default.default`).
  const loaded = (await import(configFile)) as {
    default: ReadmeScreenshotConfig | { default: ReadmeScreenshotConfig };
  };
  const config: ReadmeScreenshotConfig =
    'default' in loaded.default ? loaded.default.default : loaded.default;
  await config.seed?.(request);
  mkdirSync(OUT_DIR, { recursive: true });
  for (const device of DEVICES) {
    for (const colorScheme of config.schemes ?? ['light', 'dark']) {
      const context = await browser.newContext({
        baseURL,
        viewport: device.viewport,
        hasTouch: device.hasTouch,
        colorScheme,
        locale: 'en-US',
        timezoneId: 'Asia/Seoul',
      });
      const page = await context.newPage();
      for (const screen of config.screens) {
        if (config.open) await config.open(page, screen.path);
        else {
          await page.goto(screen.path);
          await page.waitForLoadState('networkidle');
        }
        await page.screenshot({
          path: join(OUT_DIR, `${screen.name}-${device.name}-${colorScheme}.png`),
          animations: 'disabled',
          caret: 'hide',
        });
      }
      await context.close();
    }
  }
});
