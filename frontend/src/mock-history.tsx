import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { type FormEvent, Fragment, useCallback, useRef, useState } from 'react';

import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { EmptyState } from './components/ui/empty-state';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Notice } from './components/ui/notice';
import { formatDateTime, formatDecimal, formatWon, langOf, realDate, sharesOf } from './format';
import { type RequestError, requestJson } from './lib/api';
import { serviceToday } from './lib/format';
import { useNotice } from './lib/use-notice';
import { mockKeys } from './mock-query';
import { useLoadError } from './query-reads';
import { formatMonthDay, formatPrice } from './quote-format';
import { useRefocus } from './use-refocus';

// #40 Quick date chips (Today, 7 days, This month), the applied filters as removable chips, and an empty state
// with Clear all filters when nothing matches.
// #54 Orders of the mock account, newest first, 50 at a time (decision 2026-11-10). Filtered by order day
// (KST) and security; the server does the filtering, this screen only formats what it returns.

type Order = {
  id: number;
  security: { id: number; symbol: string; name: string | null };
  side: 'buy' | 'sell';
  quantity: string;
  price: string;
  currency: 'KRW' | 'USD';
  priceDate: string;
  fxRate: string | null;
  fxDate: string | null;
  amountKrw: number;
  feeKrw: number;
  cashAfterKrw: number;
  createdAt: string;
};
type Page = {
  orders: Order[];
  hasMore: boolean;
  securities: { id: number; symbol: string; name: string | null }[];
};
type Filter = { from: string; to: string; securityId: string };

const emptyFilter: Filter = { from: '', to: '', securityId: '' };
const selectClass =
  'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs outline-none pointer-coarse:min-h-11 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring md:text-body-sm dark:bg-foreground/5';

/** The reason a filter cannot be sent, or null. Mirrors the server rules. */
function filterProblem(filter: Filter) {
  if ((filter.from && !realDate(filter.from)) || (filter.to && !realDate(filter.to))) {
    return 'Enter a valid date';
  }
  if (filter.from && filter.to && filter.from > filter.to) {
    return 'The start date cannot be after the end date';
  }
  return null;
}

/** `date` moved by `days` days, as YYYY-MM-DD. */
function addDays(date: string, days: number) {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/** The quick ranges, ending today (service time zone). */
const quickRanges = [
  { label: 'Today', range: (today: string) => ({ from: today, to: today }) },
  { label: '7 days', range: (today: string) => ({ from: addDays(today, -6), to: today }) },
  {
    label: 'This month',
    range: (today: string) => ({ from: `${today.slice(0, 8)}01`, to: today }),
  },
];

const securityName = (security: { symbol: string; name: string | null }) =>
  security.name ?? security.symbol;

const securityLabel = (securities: Page['securities'], id: string) => {
  const found = securities.find((security) => String(security.id) === id);
  return found ? securityName(found) : `#${id}`;
};

/**
 * Every mock change reloads the loaded pages (`mockKey`, #213). The list is an infinite query keyed by the applied
 * filters; while new filters load, the list before stays on the screen (#197).
 */
export function MockHistory({ accountId }: { accountId: number }) {
  const [draft, setDraft] = useState<Filter>(emptyFilter);
  const [filter, setFilter] = useState<Filter>(emptyFilter);
  const [invalid, setInvalid] = useState(false);
  const notice = useNotice();
  const { error: showError, clear } = notice;
  const client = useQueryClient();

  const path = useCallback(
    (applied: Filter, before?: number) => {
      const params = new URLSearchParams();
      if (applied.from) params.set('from', applied.from);
      if (applied.to) params.set('to', applied.to);
      if (applied.securityId) params.set('securityId', applied.securityId);
      if (before !== undefined) params.set('before', String(before));
      const query = params.toString();
      return `/api/mock/accounts/${accountId}/orders${query ? `?${query}` : ''}`;
    },
    [accountId],
  );

  const firstPath = path(filter);
  const key = mockKeys.orders(accountId, firstPath);
  const read = useInfiniteQuery<
    Page,
    RequestError,
    InfiniteData<Page, number | undefined>,
    typeof key,
    number | undefined
  >({
    queryKey: key,
    queryFn: ({ pageParam, signal }) => requestJson<Page>(path(filter, pageParam), { signal }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.hasMore ? last.orders.at(-1)?.id : undefined),
    placeholderData: keepPreviousData,
  });
  const moreFailed = read.isFetchNextPageError;
  useLoadError(
    read.error,
    notice,
    moreFailed ? 'Could not load more trades' : 'Could not load the trades',
  );
  // The list last shown: it stays after the load for new filters failed, no longer "updating".
  const [lastShown, setLastShown] = useState(read.data);
  if (read.data !== undefined && read.data !== lastShown) {
    setLastShown(read.data);
    if (!read.isFetchingNextPage) clear();
  }
  const shown = read.data ?? lastShown;
  const page = shown && {
    orders: shown.pages.flatMap((p) => p.orders),
    hasMore: shown.pages.at(-1)?.hasMore ?? false,
    securities: shown.pages[0]?.securities ?? [],
  };

  // What is shown is about to be replaced (new filters, or a reload after an order) or belongs to other filters
  // (their load failed): it is marked busy while its load runs and cannot be continued. A quiet refetch (the window
  // got focus again) is not announced.
  const replacing =
    read.isPlaceholderData ||
    (read.isFetching &&
      !read.isFetchingNextPage &&
      client.getQueryState(key)?.isInvalidated === true);
  const updating = page !== undefined && replacing;
  const old = updating || (page !== undefined && read.data === undefined);
  const loadingMore = read.isFetchingNextPage;

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const problem = filterProblem(draft);
    if (problem) {
      setInvalid(true);
      showError(problem);
      return;
    }
    applyNow({ ...draft });
  };

  // A chip or a removed filter applies at once; the draft follows so the fields show what is applied.
  const applyNow = (next: Filter) => {
    setInvalid(false);
    clear();
    // The same filters after their load failed: try them again.
    if (path(next) === firstPath && read.isError) void read.refetch();
    setDraft(next);
    setFilter(next);
  };

  const reset = () => applyNow(emptyFilter);

  // #156 A removed chip is gone at once: the focus goes to the chip that took its place, else the last chip, else the
  // first filter field.
  const chips = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const removedAt = useRef(0);
  const refocus = useRefocus(filter, () => {
    const left = [...(chips.current?.querySelectorAll('button') ?? [])];
    return left[removedAt.current] ?? left.at(-1) ?? firstField.current;
  });
  const removeChip = (button: HTMLButtonElement, next: Filter) => {
    const shownChips = [...(chips.current?.querySelectorAll('button') ?? [])];
    removedAt.current = Math.max(shownChips.indexOf(button), 0);
    refocus.mark();
    applyNow(next);
  };

  const loadMore = () => {
    if (!page?.orders.length || loadingMore || old) return;
    void read.fetchNextPage();
  };

  const filtered = filter.from !== '' || filter.to !== '' || filter.securityId !== '';
  const field = {
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? 'mock-history-notice' : undefined,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle asHeading="h2" id="mock-history-title">
          Trade history
        </CardTitle>
        <CardDescription>
          Shows 50 orders at a time, newest first. The date is the day of the order.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          aria-label="Trade history filters"
          onSubmit={apply}
          className="grid grid-cols-2 gap-3 rounded-xl border p-4 sm:grid-cols-4 sm:items-end"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="mock-history-from">Start date</Label>
            <Input
              id="mock-history-from"
              ref={firstField}
              type="date"
              value={draft.from}
              {...field}
              onChange={(event) => setDraft({ ...draft, from: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mock-history-to">End date</Label>
            <Input
              id="mock-history-to"
              type="date"
              value={draft.to}
              {...field}
              onChange={(event) => setDraft({ ...draft, to: event.target.value })}
            />
          </div>
          <div className="col-span-2 flex flex-col gap-2 sm:col-span-1">
            <Label htmlFor="mock-history-security">Security</Label>
            <select
              id="mock-history-security"
              className={selectClass}
              value={draft.securityId}
              onChange={(event) => setDraft({ ...draft, securityId: event.target.value })}
            >
              <option value="">All securities</option>
              {(page?.securities ?? []).map((security) => (
                <option
                  key={security.id}
                  value={String(security.id)}
                  lang={langOf(securityName(security))}
                >
                  {securityName(security)} ({security.symbol})
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 flex gap-2 sm:col-span-1">
            <Button type="submit">Apply</Button>
            <Button type="button" variant="outline" onClick={reset}>
              Clear filters
            </Button>
          </div>
        </form>
        <div role="group" aria-label="Quick ranges" className="flex flex-wrap gap-2">
          {quickRanges.map((quick) => (
            <Button
              key={quick.label}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyNow({ ...filter, ...quick.range(serviceToday()) })}
            >
              {quick.label}
            </Button>
          ))}
        </div>
        {filtered ? (
          <div
            ref={chips}
            role="group"
            aria-label="Applied filters"
            className="flex flex-wrap gap-2"
          >
            {[
              filter.from ? { text: `From ${filter.from}`, next: { ...filter, from: '' } } : null,
              filter.to ? { text: `To ${filter.to}`, next: { ...filter, to: '' } } : null,
              filter.securityId
                ? {
                    text: `Security: ${securityLabel(page?.securities ?? [], filter.securityId)}`,
                    next: { ...filter, securityId: '' },
                  }
                : null,
            ].flatMap((chip) =>
              chip ? (
                <Fragment key={chip.text}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={`Remove filter: ${chip.text}`}
                    onClick={(event) => removeChip(event.currentTarget, chip.next)}
                  >
                    {chip.text} <span aria-hidden>×</span>
                  </Button>
                </Fragment>
              ) : (
                []
              ),
            )}
          </div>
        ) : null}
        <Notice id="mock-history-notice" notice={notice.notice} />
        {updating ? (
          <p role="status" className="text-body-sm text-muted-foreground">
            Updating trade history
          </p>
        ) : null}
        {!page ? (
          notice.notice?.kind === 'error' ? null : (
            <p role="status" className="text-body-sm text-muted-foreground">
              Loading trade history
            </p>
          )
        ) : page.orders.length === 0 ? (
          <EmptyState
            headingLevel="h3"
            title={filtered ? 'No trades match the filters.' : 'No trades yet.'}
            description={
              filtered
                ? 'Try a wider date range or another security.'
                : 'Orders you place show up here.'
            }
            action={
              filtered ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    // This button goes away with the filters too.
                    refocus.mark();
                    reset();
                  }}
                >
                  Clear all filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ul
              aria-labelledby="mock-history-title"
              aria-busy={updating || undefined}
              className="flex flex-col divide-y rounded-xl border aria-busy:opacity-60"
            >
              {page.orders.map((order) => (
                <li key={order.id} className="flex flex-col gap-1 px-4 py-3">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span
                      className={
                        order.side === 'buy'
                          ? 'font-semibold'
                          : 'font-semibold text-muted-foreground'
                      }
                    >
                      {order.side === 'buy' ? 'Buy' : 'Sell'}
                    </span>
                    <span className="font-medium">
                      <span lang={langOf(securityName(order.security))}>
                        {securityName(order.security)}
                      </span>{' '}
                      {sharesOf(order.quantity)}
                    </span>
                    <span className="text-body-sm text-muted-foreground">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <p className="text-body-sm text-muted-foreground tabular-nums">
                    {formatMonthDay(order.priceDate)} close{' '}
                    {formatPrice(order.price, order.currency)}
                    {order.fxRate && order.fxDate
                      ? ` · rate ₩${formatDecimal(order.fxRate)} (${formatMonthDay(order.fxDate)})`
                      : ''}
                  </p>
                  <p className="text-body-sm tabular-nums">
                    Fill amount {formatWon(order.amountKrw)} · fee {formatWon(order.feeKrw)} · cash
                    after order {formatWon(order.cashAfterKrw)}
                  </p>
                </li>
              ))}
            </ul>
            {page.hasMore ? (
              <Button
                type="button"
                variant="outline"
                aria-busy={loadingMore || undefined}
                aria-disabled={old || undefined}
                onClick={loadMore}
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </Button>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
