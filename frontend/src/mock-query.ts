import { apiKey } from './lib/query';

// #213 Query keys of the Mock trading page. Every mock read starts with `mockKey`, so an order, a new account or a
// reset refreshes the account, its holdings, its return trend and its trade history at once (it replaced the
// order counter the page passed down).

const mockPath = '/api/mock';

export const mockKey = apiKey(mockPath);

export const mockKeys = {
  /** The dashboard card: the account's summary, or that there is no account yet. */
  dashboard: () => apiKey(mockPath, 'dashboard'),
  accounts: () => apiKey(mockPath, 'accounts'),
  holdings: (accountId: number) => apiKey(mockPath, 'accounts', accountId, 'holdings'),
  snapshots: (accountId: number) => apiKey(mockPath, 'accounts', accountId, 'snapshots'),
  /** The first page of the trade history; `path` is its request path with the filters. */
  /** #293 The first page of the trade journal. */
  journal: (accountId: number) => apiKey(mockPath, 'accounts', accountId, 'journal'),
  orders: (accountId: number, path: string) =>
    apiKey(mockPath, 'accounts', accountId, 'orders', path),
};

/**
 * The `#` part of the address that opens the Mock trading page at the keep-or-sell card (#152). It is here and not in
 * the card's file because Overview links to it, and importing the card would add it to the first load.
 */
export const keepOrSellAnchor = 'keep-or-sell';
