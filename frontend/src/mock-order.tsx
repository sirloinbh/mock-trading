import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { noteLimit } from '../../shared/contract';
import { Button } from './components/ui/button';
import { ConfirmDialog } from './components/ui/confirm-dialog';
import { Label } from './components/ui/label';
import { Notice } from './components/ui/notice';
import { NumberInput } from './components/ui/number-input';
import { SegmentedControl } from './components/ui/segmented-control';
import { Textarea } from './components/ui/textarea';
import { parseQuantity } from './form-rules';
import { formatDecimal, formatWon, sharesOf } from './format';
import { RequestError, requestJson } from './lib/api';
import { useNotice } from './lib/use-notice';
import { cn } from './lib/utils';
import { MockAllIn } from './mock-all-in';
import { MockOrderBook } from './mock-order-book';
import { mockKey } from './mock-query';
import { refreshReads } from './query-reads';
import { formatMonthDay, formatPrice } from './quote-format';

// #52 Market buy and sell of one security in the mock account. The server fills at the latest stored close
// and converts US orders with the latest stored rate; this screen only shows the preview it returns (no
// amounts are computed here) and sends one request key per order, so a double click fills once.

type Side = 'buy' | 'sell';
type Preview = {
  security: { id: number; symbol: string; name: string | null; currency: 'KRW' | 'USD' };
  price: string | null;
  priceDate: string | null;
  priceStale: boolean;
  fxRate: string | null;
  fxDate: string | null;
  amountKrw: number | null;
  feeKrw: number | null;
  cashKrw: number;
  cashAfterKrw: number | null;
  heldQuantity: string;
  problem: string | null;
};
type Ready = Preview & {
  price: string;
  priceDate: string;
  amountKrw: number;
  feeKrw: number;
  cashAfterKrw: number;
};
// #80 The preview as the quantity changes, for the sticky bar: nothing is saved and no key is made.
type Live =
  { status: 'loading' } | { status: 'ready'; data: Ready } | { status: 'problem'; message: string };
const liveDelayMs = 400;

type Placed = { order: { priceDate: string }; cashKrw: number };

const sideNames: Record<Side, string> = { buy: 'Buy', sell: 'Sell' };
const sideOptions = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
] as const;

/**
 * The preview as a fillable order, or null. Every field the dialog and the order use is checked here (#197),
 * so a preview with a missing close date, fee, cash after the order or (for USD) rate is never confirmed.
 */
function readyOf(data: Preview): Ready | null {
  const { price, priceDate, amountKrw, feeKrw, cashAfterKrw } = data;
  if (
    data.problem !== null ||
    price === null ||
    priceDate === null ||
    amountKrw === null ||
    feeKrw === null ||
    cashAfterKrw === null ||
    (data.security.currency === 'USD' && data.fxRate === null)
  ) {
    return null;
  }
  return { ...data, price, priceDate, amountKrw, feeKrw, cashAfterKrw };
}

/**
 * A random (version 4) UUID for the order key, or null when the browser cannot make one. `crypto.randomUUID`
 * exists only in a secure context (HTTPS or localhost); `crypto.getRandomValues` also works on plain HTTP (#197).
 */
function newRequestKey(): string | null {
  const random = globalThis.crypto as Partial<Crypto> | undefined;
  if (typeof random?.randomUUID === 'function') return random.randomUUID();
  if (typeof random?.getRandomValues !== 'function') return null;
  const bytes = random.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40; // version 4
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // RFC 9562 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** After an order (or one whose answer was lost) every mock read loads again (`mockKey`, #213). */
export function MockOrder({
  securityId,
  title,
  currency,
  heldQuantity,
  reservedQuantity,
  inSheet = false,
}: {
  securityId: number;
  title: string;
  currency?: 'KRW' | 'USD';
  /** Shares of this security held now, when the caller knows them: it turns on the sell-all shortcut (#36). */
  heldQuantity?: string;
  /** Of those, the shares of an open position: this form cannot sell them, "Sell now" in Positions does (#143). */
  reservedQuantity?: string;
  /** The form is inside a ResponsiveModal, which scrolls by itself and has no tab bar below it (#158). */
  inSheet?: boolean;
}) {
  const client = useQueryClient();
  const ordered = () => void refreshReads(client, mockKey);
  const [side, setSide] = useState<Side>('buy');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [preview, setPreview] = useState<{
    accountId: number;
    side: Side;
    quantity: string;
    data: Ready;
  }>();
  const [live, setLive] = useState<Live>();
  const [busy, setBusy] = useState(false);
  const notice = useNotice();
  const { error: showError, status: showStatus } = notice;
  // Unique ids: a holding (#53) and the security detail can both show an order form on one page.
  const id = useId();
  const quantityInput = useRef<HTMLInputElement>(null);
  // Whole shares this form can sell (the order takes whole shares), for the sell-all shortcut.
  const reserved = Math.floor(Number(reservedQuantity ?? 0)) || 0;
  const sellAll = Math.max((Math.floor(Number(heldQuantity ?? 0)) || 0) - reserved, 0);
  // One key per order: kept while the same order is retried (also after closing the dialog, in case the
  // answer to a filled order was lost), replaced once it filled, was refused or the order changed.
  const requestKey = useRef<{ order: string; key: string } | undefined>(undefined);

  // While the quantity is valid, the preview is fetched after a pause, one at a time: a newer quantity
  // (or leaving the screen) drops the answer of the older one.
  useEffect(() => {
    const parsed = parseQuantity(quantity);
    if ('message' in parsed) {
      setLive(undefined);
      return;
    }
    let current = true;
    setLive({ status: 'loading' });
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { account } = await requestJson<{ account: { id: number } | null }>(
            '/api/mock/accounts',
          );
          if (!account) throw new Error('no account');
          const data = await requestJson<Preview>(
            `/api/mock/accounts/${account.id}/orders/preview?securityId=${securityId}&side=${side}&quantity=${parsed.quantity}`,
          );
          if (!current) return;
          const ready = readyOf(data);
          setLive(
            ready
              ? { status: 'ready', data: ready }
              : { status: 'problem', message: data.problem ?? 'No close price to fill at yet' },
          );
        } catch {
          // The Review order step shows the reason; the bar just stays quiet.
          if (current) setLive(undefined);
        }
      })();
    }, liveDelayMs);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [quantity, side, securityId]);

  const check = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const parsed = parseQuantity(quantity);
    if ('message' in parsed) {
      setInvalid(true);
      showError(parsed.message);
      return;
    }
    if (note.length > noteLimit) {
      showError(`Keep the note to ${noteLimit.toLocaleString('en-US')} characters or fewer`);
      return;
    }
    setInvalid(false);
    setBusy(true);
    try {
      // The account is read each time, so an account reset in the meantime is never ordered against.
      const { account } = await requestJson<{ account: { id: number } | null }>(
        '/api/mock/accounts',
      );
      if (!account) {
        showError('Create a mock trading account first');
        return;
      }
      const data = await requestJson<Preview>(
        `/api/mock/accounts/${account.id}/orders/preview?securityId=${securityId}&side=${side}&quantity=${parsed.quantity}`,
      );
      const ready = readyOf(data);
      if (!ready) {
        showError(data.problem ?? 'Cannot place the order');
        return;
      }
      const order = `${account.id}:${securityId}:${side}:${parsed.quantity}`;
      if (requestKey.current?.order !== order) {
        const key = newRequestKey();
        if (!key) {
          showError(
            'This browser cannot create an order key, so the order cannot be placed. Open the app over HTTPS and try again',
          );
          return;
        }
        requestKey.current = { order, key };
      }
      notice.clear();
      setPreview({ accountId: account.id, side, quantity: parsed.quantity, data: ready });
    } catch (cause) {
      showError(cause, 'Could not check the order');
    } finally {
      setBusy(false);
    }
  };

  const place = async () => {
    if (!preview || !requestKey.current) return;
    const { accountId } = preview;
    try {
      const placed = await requestJson<Placed>(`/api/mock/accounts/${accountId}/orders`, {
        method: 'POST',
        body: {
          securityId,
          side: preview.side,
          quantity: preview.quantity,
          requestKey: requestKey.current.key,
          // What the dialog showed: the server refuses the order if its close or rate changed since.
          expectedPrice: preview.data.price,
          expectedPriceDate: preview.data.priceDate,
          expectedFxRate: preview.data.fxRate,
          // #293 The reason for the order, kept in the journal; blank means none.
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      requestKey.current = undefined;
      setPreview(undefined);
      setQuantity('');
      setNote('');
      showStatus(
        `${preview.side === 'buy' ? 'Bought' : 'Sold'} ${sharesOf(preview.quantity)} of ${title} at the ${formatMonthDay(placed.order.priceDate)} close. Cash ${formatWon(placed.cashKrw)}`,
      );
      ordered();
    } catch (cause) {
      // A refusal (409: cash, holdings, price changed) closes the dialog so the reason shows on the screen.
      // A 5xx (for example a proxy timeout) may come after the order committed, so it is treated like a
      // lost connection below.
      if (cause instanceof RequestError && cause.status !== undefined && cause.status < 500) {
        requestKey.current = undefined;
        setPreview(undefined);
        showError(cause, 'Could not place the order');
        throw cause;
      }
      // A lost connection keeps the key, so pressing again cannot fill twice. The order may have filled
      // anyway, so the account card is reloaded to show the cash as it is now.
      showError(
        `${cause instanceof Error ? cause.message : 'Could not place the order'}. The order may have been filled, so check your account cash`,
      );
      ordered();
      throw cause;
    }
  };

  const ready = preview?.data;
  const description = ready ? (
    <span className="flex flex-col gap-1">
      <span>
        {`Fills at the ${formatMonthDay(ready.priceDate)} close of ${formatPrice(ready.price, ready.security.currency)}${
          ready.priceStale ? ' (delayed quote)' : ''
        }.`}
      </span>
      {ready.fxRate && ready.fxDate ? (
        <span>
          Converted to won at ₩{formatDecimal(ready.fxRate)} per dollar (
          {formatMonthDay(ready.fxDate)} base rate).
        </span>
      ) : null}
      {preview?.side === 'sell' ? (
        <span>
          Selling {formatDecimal(preview.quantity)} of the {sharesOf(ready.heldQuantity)} held.
        </span>
      ) : null}
      <span>
        Fill amount {formatWon(ready.amountKrw)} · fee {formatWon(ready.feeKrw)}
      </span>
      <span>Cash after order {formatWon(ready.cashAfterKrw)}</span>
    </span>
  ) : undefined;

  return (
    // Named after the security: a holding (#53) and the security detail can each show a form on one page.
    <section aria-label={`${title} mock order`} className="flex flex-col gap-3">
      {currency === 'KRW' ? <MockOrderBook securityId={securityId} title={title} /> : null}
      {currency === 'KRW' ? <MockAllIn securityId={securityId} title={title} /> : null}
      <h3 className="text-body font-semibold">Mock order</h3>
      <form
        aria-label={`${title} mock order`}
        onSubmit={(event) => void check(event)}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex flex-col gap-2">
          <span className="text-body-sm font-medium">Order type</span>
          <SegmentedControl
            label="Order type"
            options={sideOptions}
            value={side}
            onValueChange={setSide}
          />
        </div>
        <div className="flex flex-col gap-2 sm:w-52">
          <Label htmlFor={`${id}-quantity`}>Quantity (shares)</Label>
          <NumberInput
            id={`${id}-quantity`}
            ref={quantityInput}
            label="Quantity (shares)"
            min={0}
            max={1_000_000}
            autoComplete="off"
            value={quantity}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-notice` : undefined}
            onValueChange={(next) => {
              if (invalid) setInvalid(false);
              setQuantity(next);
            }}
          />
          {side === 'sell' && sellAll > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => {
                setInvalid(false);
                setQuantity(String(sellAll));
              }}
            >
              {`Sell all ${sellAll.toLocaleString('en-US')} ${reserved > 0 ? 'available' : 'held'}`}
            </Button>
          ) : null}
          {side === 'sell' && reserved > 0 ? (
            <p className="text-body-sm text-muted-foreground">
              {`${sharesOf(String(reserved))} belong to an open position. Use Sell now in Positions for them.`}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:min-w-64 sm:flex-1">
          <Label htmlFor={`${id}-note`}>Why this order (optional)</Label>
          <Textarea
            id={`${id}-note`}
            value={note}
            limit={noteLimit}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        {/* #36: on a phone the button stays above the tab bar while the note is typed. It stays enabled while
            checking so focus is kept; `busy` ignores a second press. */}
        <div
          data-testid="order-bar"
          className={cn(
            'sticky z-[var(--z-sticky)] -mx-1 flex flex-col gap-2 border-t bg-background px-1 py-3 sm:static sm:mx-0 sm:border-0 sm:p-0',
            // Browsers measure `bottom` from inside the sheet's own padding (p-6), so -6 is its edge.
            inSheet ? '-bottom-6' : 'bottom-[calc(3.5rem+env(safe-area-inset-bottom))]',
          )}
        >
          {/* #80 The amounts of the order, as the quantity changes. They come from the server's preview. */}
          <p
            role="status"
            aria-live="polite"
            data-testid="order-live"
            className="text-body-sm text-muted-foreground"
          >
            {live?.status === 'loading' ? 'Checking the order…' : null}
            {live?.status === 'ready'
              ? `Fill ${formatWon(live.data.amountKrw)} · fee ${formatWon(live.data.feeKrw)} · cash after ${formatWon(live.data.cashAfterKrw)}`
              : null}
            {live?.status === 'problem' ? live.message : null}
          </p>
          <Button type="submit" aria-busy={busy || undefined} className="max-sm:w-full">
            {busy ? 'Checking…' : 'Review order'}
          </Button>
        </div>
      </form>
      <Notice id={`${id}-notice`} notice={notice.notice} />
      <ConfirmDialog
        title={
          preview
            ? `${sideNames[preview.side]} ${sharesOf(preview.quantity)} of ${title}`
            : 'Review order'
        }
        description={description}
        confirmLabel={preview ? sideNames[preview.side] : 'Order'}
        destructive={false}
        open={preview !== undefined}
        onOpenChange={(open) => {
          if (!open) setPreview(undefined);
        }}
        onConfirm={place}
        returnFocusRef={quantityInput}
      />
    </section>
  );
}
