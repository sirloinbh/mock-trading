import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the overview page loads, reaches the API and has no accessibility violations', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  // #157 The interface is English, and each page has its own title.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Overview · Mock Trading');
  await expect(page.getByRole('region', { name: 'Mock trading' })).toBeVisible();
  await expect(page.getByText('Server connected')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mock trading' }).getByRole('status')).toHaveCount(
    0,
  );
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('the overview page fits a 360px wide phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Mock trading' })).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});
