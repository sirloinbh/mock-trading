import { type QueryKey, useQuery } from '@tanstack/react-query';
import { TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { AlertBanner } from './components/ui/alert-banner';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { EmptyState } from './components/ui/empty-state';
import { Skeleton } from './components/ui/skeleton';
import { StatCard } from './components/ui/stat-card';
import { formatWon, signedPercent } from './format';
import type { Health } from './health';
import { type RequestError, requestJson } from './lib/api';
import { keepOrSellAnchor } from './mock-keep-or-sell';
import { mockKeys } from './mock-query';
import type { ReturnPoint } from './mock-return-chart';
import { Page } from './page';
import { ReturnSparkline } from './return-sparkline';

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
type Snapshots = { startDate: string; initialCashKrw: number; snapshots: ReturnPoint[] };
type MockState =
  { open: false } | ({ open: true; points: ReturnPoint[]; questions: number } & MockSummary);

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

/** The start (0% on the account's first day) and every saved day, oldest first (as the return chart draws it). */
function returnPoints(data: Snapshots): ReturnPoint[] {
  const start: ReturnPoint = {
    date: data.startDate,
    totalKrw: data.initialCashKrw,
    profitKrw: 0,
    returnPct: '0.00',
  };
  return data.snapshots[0]?.date === data.startDate ? data.snapshots : [start, ...data.snapshots];
}

// The trend and the open questions are extras: when one fails the KPI cards still show, without it.
const loadMock = async (signal: AbortSignal): Promise<MockState> => {
  const { account } = await requestJson<MockAccount>('/api/mock/accounts', { signal });
  if (!account) return { open: false };
  const [data, snapshots, questions] = await Promise.all([
    requestJson<MockSummary>(`/api/mock/accounts/${account.id}/holdings`, { signal }),
    requestJson<Snapshots>(`/api/mock/accounts/${account.id}/snapshots`, { signal }).catch(
      () => undefined,
    ),
    requestJson<{ questions: { status: string }[] }>(
      `/api/mock/accounts/${account.id}/next-day-questions`,
      {
        signal,
      },
    ).catch(() => undefined),
  ]);
  return {
    open: true,
    summary: data.summary,
    points: snapshots ? returnPoints(snapshots) : [],
    // The endpoint sends every question of today; the answered and closed ones need nothing from the user (#145).
    questions: questions?.questions.filter((question) => question.status === 'open').length ?? 0,
  };
};

export function DashboardPage({ health }: { health: Health }) {
  return (
    <Page title="Overview" description="Your mock account at a glance." health={health}>
      <MockCard />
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

function MockSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="grid gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-28" />
      ))}
    </div>
  );
}

/** Up and down are shown by an icon and the sign in the text, so colour is not the only cue. */
function Trend({ amount }: { amount: number | null }) {
  if (amount === null || amount === 0) return <Wallet aria-hidden />;
  return amount > 0 ? <TrendingUp aria-hidden /> : <TrendingDown aria-hidden />;
}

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
        <MockSkeleton />
      ) : !data.open ? (
        <EmptyState
          headingLevel="h3"
          icon={<Wallet />}
          title="No mock account yet"
          description="Open one with practice money to place your first mock trade."
          action={
            <Button asChild>
              <Link to="/mock-trading">Create account</Link>
            </Button>
          }
        />
      ) : (
        <>
          {data.questions > 0 ? (
            <AlertBanner
              action={
                <Button asChild variant="outline" size="sm">
                  <Link to={`/mock-trading#${keepOrSellAnchor}`}>Answer now</Link>
                </Button>
              }
            >
              {data.questions === 1
                ? '1 keep-or-sell question is waiting for today.'
                : `${data.questions} keep-or-sell questions are waiting for today.`}
            </AlertBanner>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Total assets"
              value={data.summary.totalKrw === null ? '-' : formatWon(data.summary.totalKrw)}
              unit=""
              icon={<Wallet aria-hidden />}
              foot={`Cash ${formatWon(data.summary.cashKrw)}`}
            />
            <StatCard
              label="Gain/loss"
              value={data.summary.profitKrw === null ? '-' : signedWon(data.summary.profitKrw)}
              unit=""
              icon={<Trend amount={data.summary.profitKrw} />}
              foot="Since the account started"
            />
            <StatCard
              label="Return"
              value={data.summary.returnPct === null ? '-' : signedPercent(data.summary.returnPct)}
              unit=""
              icon={
                <Trend
                  amount={data.summary.returnPct === null ? null : Number(data.summary.returnPct)}
                />
              }
              foot="On the starting cash"
            />
          </div>
          <ReturnSparkline points={data.points} />
        </>
      )}
    </SummaryCard>
  );
}
