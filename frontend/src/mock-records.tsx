import { formatDateTime, formatWon } from './format';
import { useApiQuery } from './lib/query';
import { MockHistory } from './mock-history';
import { MockJournal } from './mock-journal';
import { mockKeys } from './mock-query';
import { MockReturns } from './mock-returns';
import { ReturnComparison } from './return-comparison';

// #152 What already happened: the returns, the journal, the history and the previous accounts. It comes last on the
// Mock trading page, after everything that waits for the user. A failed account read is shown by MockAccount.

type Account = { id: number; initialCashKrw: number; createdAt: string; closedAt: string | null };
type State = { account: Account | null; closedAccounts: (Account & { cashKrw: number })[] };

export function MockRecords() {
  const { data: state } = useApiQuery<State>(mockKeys.accounts(), '/api/mock/accounts');
  if (!state) return null;
  const { account, closedAccounts } = state;
  return (
    <>
      {account ? (
        // #54 Only the open account's return and orders are shown; keyed so a reset starts them over.
        <>
          <MockReturns key={`returns-${account.id}`} accountId={account.id} />
          <ReturnComparison key={`comparison-${account.id}`} accountId={account.id} />
          <MockJournal key={`journal-${account.id}`} accountId={account.id} />
          <MockHistory key={`history-${account.id}`} accountId={account.id} />
        </>
      ) : null}
      {closedAccounts.length > 0 ? (
        <section aria-labelledby="mock-closed-title" className="flex flex-col gap-3">
          <h2 id="mock-closed-title">Previous accounts</h2>
          <ul
            aria-labelledby="mock-closed-title"
            className="flex flex-col divide-y rounded-xl border"
          >
            {closedAccounts.map((closed) => (
              <li key={closed.id} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                <span className="text-body-sm text-muted-foreground">
                  {formatDateTime(closed.createdAt)} ~{' '}
                  {closed.closedAt ? formatDateTime(closed.closedAt) : ''}
                </span>
                <span className="text-body-sm tabular-nums">
                  Started with {formatWon(closed.initialCashKrw)} · last cash{' '}
                  {formatWon(closed.cashKrw)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
