import { type QueryKey, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { formatWon, signedPercent } from './format';
import type { Health } from './health';
import { type RequestError, requestJson } from './lib/api';
import { mockKeys } from './mock-query';
import { Page } from './page';

// #55 The first screen: the mock account at a glance. The card asks the same API as the Mock trading page, so the
// values match it, and loads on its own, so a failure shows a retry and not an empty page. Mock money is
// practice money, not real assets.

type MockAccount = { account: { id: number } | null };
type MockSummary = {
  summary: {
    cashKrw: number;
    totalKrw: number | null;
    profitKrw: number | null;
    returnPct: string | null;
  };
};
type MockState = { open: false } | ({ open: true } & MockSummary);

/**
 * One card's data on the shared query layer (#278): undefined while loading; `failed` after an error, with `retry`
 * to ask again. A card whose key another page also reads (the ledger summary) shares that page's answer.
 */
function useCardData<T>(key: QueryKey, load: (signal: AbortSignal) => Promise<T>) {
  const query = useQuery<T, RequestError>({
    queryKey: key,
    queryFn: ({ signal }) => load(signal),
  });
  return {
    data: query.data,
    failed: query.isError && query.data === undefined,
    retry: () => void query.refetch(),
  };
}

const signedWon = (amount: number) =>
  amount > 0 ? `+${formatWon(amount)}` : amount < 0 ? `-${formatWon(-amount)}` : formatWon(0);

const loadMock = async (signal: AbortSignal): Promise<MockState> => {
  const { account } = await requestJson<MockAccount>('/api/mock/accounts', { signal });
  if (!account) return { open: false };
  const data = await requestJson<MockSummary>(`/api/mock/accounts/${account.id}/holdings`, {
    signal,
  });
  return { open: true, summary: data.summary };
};

export function DashboardPage({ health }: { health: Health }) {
  return (
    <Page title="Overview" description="Your mock account at a glance." health={health}>
      <div className="grid gap-4 lg:grid-cols-3">
        <MockCard />
      </div>
    </Page>
  );
}

function SummaryCard({
  id,
  title,
  description,
  to,
  linkText,
  failed,
  onRetry,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  to: string;
  linkText: string;
  failed: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  return (
    <Card aria-labelledby={`${id}-title`} role="region">
      <CardHeader>
        <CardTitle id={`${id}-title`} asHeading="h2">
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {failed ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-body-sm text-muted-foreground">Could not load this card.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Retry loading ${title}`}
              onClick={onRetry}
            >
              Try again
            </Button>
          </div>
        ) : (
          children
        )}
        <div className="mt-auto">
          <Button asChild variant="outline" size="sm">
            <Link to={to}>{linkText}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Values({ items }: { items: [string, string][] }) {
  return (
    <dl className="flex flex-col gap-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3">
          <dt className="text-body-sm text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const Loading = () => (
  <p role="status" className="text-body-sm text-muted-foreground">
    Loading
  </p>
);
const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-body-sm text-muted-foreground">{children}</p>
);

function MockCard() {
  const { data, failed, retry } = useCardData(mockKeys.dashboard(), loadMock);
  return (
    <SummaryCard
      id="dashboard-mock"
      title="Mock trading"
      to="/mock-trading"
      linkText="Open mock trading"
      failed={failed}
      onRetry={retry}
    >
      {data === undefined ? (
        <Loading />
      ) : !data.open ? (
        <Empty>No mock account yet. Open one on the mock trading page.</Empty>
      ) : (
        <Values
          items={[
            [
              'Total assets',
              data.summary.totalKrw === null ? '-' : formatWon(data.summary.totalKrw),
            ],
            [
              'Gain/loss',
              data.summary.profitKrw === null ? '-' : signedWon(data.summary.profitKrw),
            ],
            [
              'Return',
              data.summary.returnPct === null ? '-' : signedPercent(data.summary.returnPct),
            ],
          ]}
        />
      )}
    </SummaryCard>
  );
}
