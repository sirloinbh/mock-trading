import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { ConfirmDialog } from './components/ui/confirm-dialog';
import { EmptyState } from './components/ui/empty-state';
import { Notice } from './components/ui/notice';
import { Skeleton } from './components/ui/skeleton';
import {
  formatDateTime,
  formatDecimal,
  formatWon,
  langOf,
  sharesOf,
  signedPercent,
} from './format';
import { RequestError, requestJson } from './lib/api';
import { apiKey, useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { mockKey, mockKeys } from './mock-query';
import { refreshReads, useLoadError } from './query-reads';
import { useRefocus } from './use-refocus';

// #39 Open positions are grouped by strategy (undecided first, since those wait for a choice), then the sold ones.
// #307 Positions bought all-in at the best ask. A new position is "undecided" until the strategy is chosen: day
// trade (sold by a rule, #309) or long hold (asked again each morning, #310). Amounts come from the server.
// #143 "Sell now" sells any open position at the best bid; the dialog shows the bid read just before it opened.

type Strategy = 'undecided' | 'day_trade' | 'long_hold';
type ExitReason = 'take_profit' | 'stop_loss' | 'manual';
type Position = {
  id: number;
  security: { id: number; symbol: string; name: string | null };
  quantity: string;
  strategy: Strategy;
  strategyChosenAt: string | null;
  strategySource: string | null;
  openedAt: string;
  closedAt: string | null;
  /** Set when a day trade reached neither level and became a long hold (#309). */
  carriedOverAt?: string | null;
  exitReason?: ExitReason | null;
  /** What the sale left after both fees and the tax, in won and against the buy cost. */
  netGainKrw?: number | null;
  netGainPct?: string | null;
  buy: { price: string; amountKrw: number; feeKrw: number };
  sell: { price: string; amountKrw: number; feeKrw: number; taxKrw: number } | null;
};

const strategyNames: Record<Strategy, string> = {
  undecided: 'Undecided',
  day_trade: 'Day trade',
  long_hold: 'Long hold',
};
// #153 What each choice does (backend/src/mock/day-trade.ts and long-hold.ts), said before it is made.
const strategyRules = [
  [
    'Day trade',
    'sells the whole position by itself at +5% or -3% of the buy price, only on the day you choose it. If the price is already past one of them, it sells within a minute. If it reaches neither by 15:20, it becomes a long hold. It can be chosen only on a trading day before 15:20.',
  ],
  ['Long hold', 'is kept. Each trading morning you are asked whether to keep or sell it.'],
] as const;
const exitReasons: Record<ExitReason, string> = {
  take_profit: 'Take profit',
  stop_loss: 'Stop loss',
  manual: 'Manual sale',
};
/** "+₩20,000" or "-₩1,234": the sign is part of the text, so the result is not shown by colour alone. */
const signedWon = (amount: number) => `${amount > 0 ? '+' : ''}${formatWon(amount)}`;
const nameOf = (position: Position) => position.security.name ?? position.security.symbol;

function PositionRow({
  position,
  busy,
  choose,
  reviewSale,
}: {
  position: Position;
  busy: boolean;
  choose: (position: Position, strategy: 'day_trade' | 'long_hold') => void;
  reviewSale: (position: Position, button: HTMLButtonElement) => void;
}) {
  const title = nameOf(position);
  return (
    <li
      aria-label={title}
      className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span lang={langOf(title)} className="text-body font-medium">
            {title}
          </span>
          <Badge variant={position.strategy === 'undecided' ? 'outline' : 'secondary'}>
            {strategyNames[position.strategy]}
          </Badge>
        </div>
        {position.netGainKrw != null ? (
          <p className="text-body font-medium tabular-nums">
            Net result {signedWon(position.netGainKrw)}
            {position.netGainPct != null ? ` (${signedPercent(position.netGainPct)})` : ''}
            {position.exitReason ? ` · ${exitReasons[position.exitReason]}` : ''}
          </p>
        ) : null}
        <p className="text-body-sm text-muted-foreground">
          {sharesOf(position.quantity)} bought at ₩{formatDecimal(position.buy.price)} ·{' '}
          {formatWon(position.buy.amountKrw)} + fee {formatWon(position.buy.feeKrw)}
        </p>
        {position.carriedOverAt ? (
          <p className="text-body-sm text-muted-foreground">
            A day trade that was not filled. It became a long hold on{' '}
            {formatDateTime(position.carriedOverAt)}.
          </p>
        ) : null}
        {position.sell ? (
          <p className="text-body-sm text-muted-foreground">
            Sold at ₩{formatDecimal(position.sell.price)} · {formatWon(position.sell.amountKrw)} −
            fee {formatWon(position.sell.feeKrw)} − tax {formatWon(position.sell.taxKrw)}
          </p>
        ) : position.strategyChosenAt && !position.carriedOverAt ? (
          <p className="text-body-sm text-muted-foreground">
            Chosen {formatDateTime(position.strategyChosenAt)}
            {position.strategySource ? ` (${position.strategySource})` : ''}
          </p>
        ) : null}
      </div>
      {position.closedAt === null ? (
        <div className="flex flex-wrap gap-2">
          {position.strategy === 'undecided' ? (
            <div
              role="group"
              data-undecided
              aria-label={`${title} strategy`}
              aria-describedby="mock-strategy-rules"
              className="flex gap-2"
            >
              <Button
                type="button"
                variant="outline"
                aria-disabled={busy || undefined}
                onClick={() => choose(position, 'day_trade')}
              >
                Day trade
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-disabled={busy || undefined}
                onClick={() => choose(position, 'long_hold')}
              >
                Long hold
              </Button>
            </div>
          ) : null}
          <Button
            type="button"
            variant="destructive"
            aria-label={`Sell now: ${title}`}
            aria-disabled={busy || undefined}
            onClick={(event) => reviewSale(position, event.currentTarget)}
          >
            Sell now
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/** The open positions and the latest sold ones of the open mock account. Reloads with every mock change (#213). */
export function MockPositions() {
  const client = useQueryClient();
  const accounts = useApiQuery<{ account: { id: number } | null }>(
    mockKeys.accounts(),
    '/api/mock/accounts',
  );
  const accountId = accounts.data?.account?.id;
  const read = useApiQuery<{ positions: Position[] }>(
    apiKey('/api/mock', 'accounts', accountId, 'positions'),
    `/api/mock/accounts/${accountId}/positions`,
    { enabled: accountId !== undefined },
  );
  const notice = useNotice();
  const { error: showError, status: showStatus } = notice;
  useLoadError(read.error, notice, 'Could not load the positions');
  const [busy, setBusy] = useState(false);
  const [selling, setSelling] = useState<{ position: Position; bid: string }>();
  const title = useRef<HTMLHeadingElement>(null);
  // Back to the pressed button, or to the heading once the sale took the button away.
  const returnFocus = useRef<HTMLElement>(null);
  // #156 A chosen strategy takes the pressed button away and moves the row to another group: the focus goes to the
  // next undecided position, else to the heading.
  const content = useRef<HTMLDivElement>(null);
  const refocus = useRefocus(
    read.data,
    () => content.current?.querySelector<HTMLElement>('[data-undecided] button') ?? title.current,
  );

  if (accountId === undefined) return null;
  const positions = read.data?.positions ?? [];
  const open = positions.filter((position) => position.closedAt === null);
  const groups = [
    { title: 'Undecided', rows: open.filter((position) => position.strategy === 'undecided') },
    { title: 'Day trade', rows: open.filter((position) => position.strategy === 'day_trade') },
    { title: 'Long hold', rows: open.filter((position) => position.strategy === 'long_hold') },
    { title: 'Sold', rows: positions.filter((position) => position.closedAt !== null) },
  ].filter((group) => group.rows.length > 0);

  const choose = async (position: Position, strategy: 'day_trade' | 'long_hold') => {
    if (busy) return;
    setBusy(true);
    try {
      await requestJson(`/api/mock/positions/${position.id}/strategy`, {
        method: 'POST',
        body: { strategy, source: 'web' },
      });
      showStatus(`${nameOf(position)}: ${strategyNames[strategy].toLowerCase()} chosen`);
    } catch (cause) {
      showError(cause, 'Could not save the strategy');
    } finally {
      setBusy(false);
      refocus.mark();
      void refreshReads(client, mockKey);
    }
  };

  const reviewSale = async (position: Position, button: HTMLButtonElement) => {
    if (busy) return;
    setBusy(true);
    try {
      const quote = await requestJson<{ bids: { price: string }[] }>(
        `/api/mock/quotes/${position.security.id}`,
      );
      const bid = quote.bids[0]?.price;
      if (!bid) {
        showError('There is no bid in the order book right now');
        return;
      }
      notice.clear();
      returnFocus.current = button;
      setSelling({ position, bid });
    } catch (cause) {
      showError(cause, 'Could not read the live price');
    } finally {
      setBusy(false);
    }
  };

  const sell = async () => {
    if (!selling) return;
    const name = nameOf(selling.position);
    try {
      const { position: sold } = await requestJson<{ position: Position }>(
        `/api/mock/positions/${selling.position.id}/sell`,
        { method: 'POST' },
      );
      returnFocus.current = title.current;
      setSelling(undefined);
      showStatus(
        `Sold ${sharesOf(sold.quantity)} of ${name}${sold.sell ? ` at ₩${formatDecimal(sold.sell.price)}` : ''}`,
      );
    } catch (cause) {
      // A refusal (closed market, already sold) closes the dialog so the reason shows on the screen. After a lost
      // answer it stays open: pressing again cannot sell twice, the server refuses a sold position.
      if (cause instanceof RequestError && cause.status !== undefined && cause.status < 500) {
        setSelling(undefined);
        showError(cause, 'Could not sell the position');
      } else {
        showError(
          `${cause instanceof Error ? cause.message : 'Could not sell the position'}. The sale may have gone through, so check the position`,
        );
      }
      throw cause;
    } finally {
      void refreshReads(client, mockKey);
    }
  };

  return (
    <Card aria-labelledby="mock-positions-title">
      <CardHeader>
        <CardTitle
          asHeading="h2"
          id="mock-positions-title"
          ref={title}
          tabIndex={-1}
          className="outline-none"
        >
          Positions
        </CardTitle>
        <CardDescription>
          All-in buys at the best ask. Choose day trade or long hold for each new position.
        </CardDescription>
      </CardHeader>
      <CardContent ref={content} className="flex flex-col gap-3">
        <Notice id="mock-positions-notice" notice={notice.notice} />
        {read.isPending ? (
          <div role="status" aria-label="Loading positions" className="flex flex-col gap-2">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : !read.data ? (
          // The notice above says why; an empty list would hide positions that may be open (#151).
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => {
              void read.refetch();
              // The button goes away while loading, so focus stays in the card on its heading.
              title.current?.focus();
            }}
          >
            Try again
          </Button>
        ) : positions.length === 0 ? (
          <EmptyState
            headingLevel="h3"
            title="No positions yet"
            description="Search for a security below and use All-in buy to open one."
          />
        ) : (
          <>
            {groups.map(({ title, rows }) => (
              <section key={title} aria-label={title} className="flex flex-col gap-2">
                <h3 className="text-body-sm font-semibold">
                  {title} <span className="font-normal text-muted-foreground">({rows.length})</span>
                </h3>
                {title === 'Undecided' ? (
                  <div id="mock-strategy-rules" className="flex flex-col gap-1 text-body-sm">
                    {strategyRules.map(([name, rule]) => (
                      <p key={name}>
                        <strong className="font-medium">{name}</strong> {rule}
                      </p>
                    ))}
                    <p>You choose once. The choice cannot be changed later.</p>
                  </div>
                ) : null}
                <ul aria-label={`${title} positions`} className="flex flex-col gap-2">
                  {rows.map((position) => (
                    <PositionRow
                      key={position.id}
                      position={position}
                      busy={busy}
                      choose={(p, s) => void choose(p, s)}
                      reviewSale={(p, button) => void reviewSale(p, button)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
        <ConfirmDialog
          title={
            selling
              ? `Sell ${sharesOf(selling.position.quantity)} of ${nameOf(selling.position)}`
              : 'Sell position'
          }
          description={
            selling ? (
              <span className="flex flex-col gap-1">
                <span>The best bid is ₩{formatDecimal(selling.bid)} now.</span>
                <span>
                  The whole position sells at the best bid of that moment, less the fee and, for a
                  stock, the transaction tax.
                </span>
              </span>
            ) : undefined
          }
          confirmLabel="Sell now"
          open={selling !== undefined}
          onOpenChange={(next) => {
            if (!next) setSelling(undefined);
          }}
          onConfirm={sell}
          returnFocusRef={returnFocus}
        />
      </CardContent>
    </Card>
  );
}
