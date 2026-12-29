import { DailyPick } from './daily-pick';
import type { Health } from './health';
import { MockAccount } from './mock-account';
import { MockKeepOrSell } from './mock-keep-or-sell';
import { MockPositions } from './mock-positions';
import { MockRecords } from './mock-records';
import { Page } from './page';
import { SecuritySearch } from './security-search';

/**
 * #152 What waits for the user comes first (the question that closes at 15:00), then the account, the positions and the
 * search to buy from; the records of what already happened come last.
 * #213 All sections read under `mockKey`: an order placed in one reloads the others.
 */
export function MockTradingPage({ health }: { health: Health }) {
  return (
    <Page title="Mock trading" health={health}>
      <MockKeepOrSell />
      <DailyPick />
      <MockAccount />
      <MockPositions />
      <SecuritySearch orders />
      <MockRecords />
    </Page>
  );
}
