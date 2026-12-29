import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { openMainMenu } from './support/main-menu.js';

// The mock trading flow that needs no price source: the e2e API runs without PRICE_SOURCE (the Playwright config is
// a managed file), so ordering needs a quote and is covered by the unit tests and the backend tests instead.
test('open the mock account, see it on the Overview card, and find the Kakao card in Settings', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/mock-trading');
  await expect(page.getByRole('heading', { level: 1, name: 'Mock trading' })).toBeVisible();

  // A fresh database has no account; a re-run on the same database already has one.
  const create = page.getByRole('form', { name: 'Create a mock trading account' });
  const cash = page.getByText('Cash balance', { exact: true });
  // The page content loads after the heading, so wait until it is known which of the two it is (#152).
  await expect(create.or(cash)).toBeVisible();
  if (await create.isVisible()) {
    await create.getByLabel('Starting amount (KRW)').fill('10000000');
    await create.getByRole('button', { name: 'Create account' }).click();
  }
  await expect(page.getByRole('heading', { level: 2, name: 'Mock trading account' })).toBeVisible();
  await expect(cash).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Find a security' })).toBeVisible();

  // #152 The search to buy from comes before the records of what already happened.
  await expect(page.getByRole('heading', { level: 2, name: 'Trade history' })).toBeVisible();
  const titles = await page.getByRole('heading', { level: 2 }).allTextContents();
  expect(titles.indexOf('Find a security')).toBeLessThan(titles.indexOf('Trade journal'));

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  // The Overview card reads the same account.
  await (await openMainMenu(page)).getByRole('link', { name: 'Overview' }).click();
  const card = page.getByRole('region', { name: 'Mock trading' });
  await expect(card.getByText('Total assets', { exact: true })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Open mock trading' })).toHaveAttribute(
    'href',
    '/mock-trading',
  );

  // The Kakao login returns to Settings; without keys on the server the card says so.
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 2, name: 'KakaoTalk' })).toBeVisible();
  await expect(page.getByText('Not set up on the server yet.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the Mock trading page fits a 360px wide phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/mock-trading');
  await expect(page.getByRole('heading', { level: 2, name: 'Find a security' })).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});
