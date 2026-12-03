// Managed file. Edit it in sirloinbh/project-standards templates/e2e/e2e/support/ (#1349).
// A page that scrolls sideways is broken on a phone. `expectNoHorizontalOverflow` fails when the page is wider than
// the viewport. Import `test` from this file instead of '@playwright/test' and every test also runs the check on
// the page it ends on, in every Playwright project (the `mobile` project is a 375x812 touch screen).
import { expect, type Page, test as base } from '@playwright/test';

/** Fails when the document is wider than the viewport. Call it after each navigation that opens a new screen. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `the page scrolls sideways: ${scrollWidth}px of content in a ${clientWidth}px viewport`).toBeLessThanOrEqual(clientWidth);
}

/** `test` with an automatic check of the final page; a test that never left about:blank is skipped. */
export const test = base.extend<{ overflowGuard: undefined }>({
  overflowGuard: [
    async ({ page }, use) => {
      await use(undefined);
      if (!page.isClosed() && page.url() !== 'about:blank') await expectNoHorizontalOverflow(page);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
