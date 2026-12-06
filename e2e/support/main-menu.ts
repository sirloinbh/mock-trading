import type { Locator, Page } from '@playwright/test';

/**
 * The main menu of the current screen size: the bottom tab bar on a phone (#35; with more than five pages its
 * "More" tab opens the full menu sheet), the navigation rail or the sidebar on a wide screen. Call it again after each click, because a sheet closes when a link is chosen.
 */
export async function openMainMenu(page: Page): Promise<Locator> {
  const open = page.getByRole('button', { name: 'More' });
  if (await open.isVisible()) {
    await open.click();
    return page.getByRole('dialog').getByRole('navigation', { name: 'Main menu' });
  }
  return page.getByRole('navigation', { name: 'Main menu' });
}
