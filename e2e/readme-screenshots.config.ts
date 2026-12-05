import type { ReadmeScreenshotConfig } from './readme-screenshots.spec.js';

// The screens the README shows (#24). The e2e API runs without a price source, so the account has cash and no
// positions; the data is the fake starting amount only.
const config: ReadmeScreenshotConfig = {
  screens: [
    { name: 'overview', path: '/' },
    { name: 'mock-trading', path: '/mock-trading' },
  ],
  seed: async (request) => {
    const response = await request.post('/api/mock/accounts', {
      data: { initialCashKrw: 10_000_000 },
    });
    // A re-run on the same test database already has the account (409).
    if (!response.ok() && response.status() !== 409)
      throw new Error(`Seeding the mock account failed: ${response.status()}`);
  },
};

export default config;
