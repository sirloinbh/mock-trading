import { useEffect, useRef, useState } from 'react';

import { ResponsiveModal } from './components/responsive-modal/responsive-modal';
import { type Column, DataTable } from './components/table/data-table';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { EmptyState } from './components/ui/empty-state';
import { Notice } from './components/ui/notice';
import { Skeleton } from './components/ui/skeleton';
import { formatDecimal, formatWon, langOf, sharesOf, signedPercent } from './format';
import { useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { MockOrder } from './mock-order';
import { mockKeys } from './mock-query';
import { useLoadError } from './query-reads';
import { formatMonthDay, formatPrice, quoteBasis } from './quote-format';

// #39 The holdings are a sortable table (cards on a phone); the order form opens from the row's Order button in
// a modal that is a sheet on a phone.
// #53 What the mock account holds and how it has done. Every amount and rate comes from the server
// (valued at the latest stored close and rate); this screen only formats them.

type Holding = {
  security: {
    id: number;
    symbol: string;
    name: string | null;
    currency: 'KRW' | 'USD';
    active: boolean;
  };
  quantity: string;
  /** Shares of an open position, which only the position itself can sell (#143). */
  reservedQuantity?: string;
  price: string | null;
  priceDate: string | null;
  /** 'fill': valued at the price of my own order-book trade until a newer close is stored (#147). */
  priceSource?: 'close' | 'fill' | null;
  priceStale: boolean;
  fxRate: string | null;
  fxDate: string | null;
  costKrw: number;
  valueKrw: number | null;
  profitKrw: number | null;
  returnPct: string | null;
};
type Data = {
  summary: {
    initialCashKrw: number;
    cashKrw: number;
    costKrw: number;
    valueKrw: number | null;
    totalKrw: number | null;
    profitKrw: number | null;
    returnPct: string | null;
  };
  holdings: Holding[];
};

const signedWon = (amount: number) =>
  amount > 0 ? `+${formatWon(amount)}` : amount < 0 ? `-${formatWon(-amount)}` : formatWon(0);

const profitText = (profit: number | null) => (profit === null ? '-' : signedWon(profit));

const heldTitle = (held: Holding) => held.security.name ?? held.security.symbol;

const closeText = (held: Holding) =>
  `${
    held.price !== null && held.priceDate !== null
      ? `${quoteBasis({ tradeDate: held.priceDate, stale: held.priceStale, source: held.priceSource })} ${formatPrice(held.price, held.security.currency)}`
      : 'No close'
  }${
    held.fxRate !== null && held.fxDate !== null
      ? ` · rate ₩${formatDecimal(held.fxRate)} (${formatMonthDay(held.fxDate)})`
      : ''
  }`;

const columns = (order: (target: { id: number; title: string }) => void): Column<Holding>[] => [
  {
    id: 'security',
    header: 'Security',
    value: (held) => heldTitle(held),
    cell: (held) => (
      <span className="flex flex-wrap items-center gap-2">
        <span lang={langOf(heldTitle(held))} className="font-medium">
          {heldTitle(held)}
        </span>
        <span className="text-body-sm text-muted-foreground">{held.security.symbol}</span>
        {held.security.active ? null : <Badge variant="warning">Trading halted</Badge>}
      </span>
    ),
  },
  {
    id: 'quantity',
    header: 'Shares',
    numeric: true,
    value: (held) => Number(held.quantity),
    cell: (held) => sharesOf(held.quantity),
  },
  { id: 'close', header: 'Latest price', cell: closeText },
  {
    id: 'value',
    header: 'Valuation',
    numeric: true,
    value: (held) => held.valueKrw,
    cell: (held) => (held.valueKrw === null ? '-' : formatWon(held.valueKrw)),
  },
  {
    id: 'cost',
    header: 'Cost basis',
    numeric: true,
    value: (held) => held.costKrw,
    cell: (held) => formatWon(held.costKrw),
  },
  {
    id: 'profit',
    header: 'Gain/loss',
    numeric: true,
    value: (held) => held.profitKrw,
    cell: (held) => profitText(held.profitKrw),
  },
  {
    id: 'return',
    header: 'Return',
    numeric: true,
    value: (held) => (held.returnPct === null ? null : Number(held.returnPct)),
    cell: (held) => (held.returnPct === null ? '-' : signedPercent(held.returnPct)),
  },
  {
    id: 'order',
    header: 'Order',
    required: true,
    cell: (held) => (
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={`${heldTitle(held)} order`}
        onClick={() => order({ id: held.security.id, title: heldTitle(held) })}
      >
        Order
      </Button>
    ),
  },
];

/**
 * Values reload with every mock change (`mockKey`, #213), so an order anywhere on the page shows here. Each holding
 * opens the order form too: a suspended security (#97) is not found by search, so this is the way to sell it.
 */
export function MockHoldings({ accountId }: { accountId: number }) {
  // Keyed by account, so values of an account that was reset in the meantime are never shown for the new one.
  const read = useApiQuery<Data>(
    mockKeys.holdings(accountId),
    `/api/mock/accounts/${accountId}/holdings`,
  );
  const loaded = read.data;
  // The holding whose order form is open.
  const [ordering, setOrdering] = useState<{ id: number; title: string }>();
  const ordered = loaded?.holdings.find((held) => held.security.id === ordering?.id);
  const notice = useNotice();
  const { status: showStatus, clear } = notice;
  useLoadError(read.error, notice, 'Could not load the holdings');

  // The heading takes the focus when the open form goes away with its sold-out holding (#279).
  const title = useRef<HTMLHeadingElement>(null);
  const [soldOut, setSoldOut] = useState(false);
  useEffect(() => {
    if (soldOut) {
      title.current?.focus();
      setSoldOut(false);
    }
  }, [soldOut]);

  // When values come back: a holding with the open form that was sold out takes its form with it, so the
  // result is said here.
  const [seen, setSeen] = useState(loaded);
  if (loaded !== seen) {
    setSeen(loaded);
    if (loaded) {
      if (ordering && !loaded.holdings.some((held) => held.security.id === ordering.id)) {
        setOrdering(undefined);
        setSoldOut(true);
        showStatus(`Sold all your ${ordering.title}`);
      } else clear();
    }
  }

  return (
    <section aria-labelledby="mock-holdings-title" className="flex flex-col gap-3">
      <h3
        id="mock-holdings-title"
        ref={title}
        tabIndex={-1}
        className="text-body font-semibold outline-none"
      >
        Holdings and returns
      </h3>
      <Notice id="mock-holdings-notice" notice={notice.notice} />
      {!loaded ? (
        notice.notice?.kind === 'error' ? null : (
          <div role="status" aria-label="Loading holdings" className="flex flex-col gap-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        )
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [
                'Total assets',
                loaded.summary.totalKrw === null ? '-' : formatWon(loaded.summary.totalKrw),
              ],
              [
                'Valuation',
                loaded.summary.valueKrw === null ? '-' : formatWon(loaded.summary.valueKrw),
              ],
              ['Account gain/loss', profitText(loaded.summary.profitKrw)],
              [
                'Return',
                loaded.summary.returnPct === null ? '-' : signedPercent(loaded.summary.returnPct),
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-xl border px-4 py-3">
                <dt className="text-body-sm text-muted-foreground">{label}</dt>
                <dd className="font-semibold break-words tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {loaded.summary.totalKrw === null ? (
            <p className="text-caption text-muted-foreground">
              Some holdings have no quote or exchange rate, so total assets could not be calculated.
            </p>
          ) : null}
          {loaded.holdings.length === 0 ? (
            <EmptyState
              headingLevel="h4"
              title="No holdings"
              description="Find a security below and place a mock order."
            />
          ) : (
            <DataTable
              caption="Holdings"
              columns={columns(setOrdering)}
              rows={loaded.holdings}
              rowKey={(held) => String(held.security.id)}
              filterable={false}
              columnToggle={false}
              pageSize={0}
              phone="cards"
            />
          )}
          <ResponsiveModal
            title={ordering ? `${ordering.title} order` : 'Order'}
            open={ordering !== undefined}
            onOpenChange={(open) => {
              if (!open) setOrdering(undefined);
            }}
          >
            {ordering && ordered ? (
              <MockOrder
                securityId={ordering.id}
                title={ordering.title}
                currency={ordered.security.currency}
                heldQuantity={ordered.quantity}
                inSheet
                {...(ordered.reservedQuantity !== undefined && {
                  reservedQuantity: ordered.reservedQuantity,
                })}
              />
            ) : null}
          </ResponsiveModal>
        </>
      )}
    </section>
  );
}
