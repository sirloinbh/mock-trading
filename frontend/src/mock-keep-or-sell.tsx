import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { ConfirmDialog } from './components/ui/confirm-dialog';
import { Notice } from './components/ui/notice';
import { formatDecimal, formatWon, langOf, sharesOf } from './format';
import { RequestError, requestJson } from './lib/api';
import { apiKey, useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { keepOrSellAnchor, mockKey, mockKeys } from './mock-query';
import { refreshReads, useLoadError } from './query-reads';
import { useRefocus } from './use-refocus';

// #310 The morning question for each long hold: keep it or sell it. The server opens the questions at 08:30, sells
// at the best bid once the market is open, and keeps the position when there is no answer by 15:00. This card
// only shows today's questions and sends the answer; it shows nothing when there are none.

type Status = 'open' | 'kept' | 'sell_queued' | 'sold' | 'expired';
type Question = {
  id: number;
  positionId: number;
  questionDate: string;
  status: Status;
  security: { id: number; symbol: string; name: string | null };
  quantity: string;
  buy: { price: string; amountKrw: number };
};

const statusText: Record<Exclude<Status, 'open'>, string> = {
  kept: 'Kept',
  sell_queued: 'Sell waiting for the market',
  sold: 'Sold',
  expired: 'Sale not filled, kept',
};

const nameOf = (question: Question) => question.security.name ?? question.security.symbol;

export function MockKeepOrSell() {
  const client = useQueryClient();
  const accounts = useApiQuery<{ account: { id: number } | null }>(
    mockKeys.accounts(),
    '/api/mock/accounts',
  );
  const accountId = accounts.data?.account?.id;
  const read = useApiQuery<{ questions: Question[] }>(
    apiKey('/api/mock', 'accounts', accountId, 'next-day-questions'),
    `/api/mock/accounts/${accountId}/next-day-questions`,
    { enabled: accountId !== undefined },
  );
  const notice = useNotice();
  const { error: showError, status: showStatus } = notice;
  useLoadError(read.error, notice, 'Could not load the keep-or-sell questions');
  const [busy, setBusy] = useState(false);
  // #153 The sale waiting for its second press, with the best bid when the order book could be read.
  const [selling, setSelling] = useState<{ question: Question; bid: string | undefined }>();
  // Back to the pressed Sell button, or past it once the answer took the button away.
  const returnFocus = useRef<HTMLElement>(null);

  const questions = read.data?.questions ?? [];

  // The card appears only after its questions load, so the browser cannot jump to it by itself. Once per visit.
  const title = useRef<HTMLHeadingElement>(null);
  const arrived = useRef(false);
  const ready = questions.length > 0;
  useEffect(() => {
    if (!ready || arrived.current || window.location.hash !== `#${keepOrSellAnchor}`) return;
    arrived.current = true;
    title.current?.focus({ preventScroll: true });
    document.getElementById(keepOrSellAnchor)?.scrollIntoView?.({ block: 'start' });
  }, [ready]);

  // #156 An answer takes the pressed button away: the focus goes to the next open question, else to the heading.
  const list = useRef<HTMLUListElement>(null);
  const nextFocus = (answered?: number) =>
    [...(list.current?.querySelectorAll<HTMLElement>('[data-question]') ?? [])]
      .find((group) => group.dataset['question'] !== String(answered))
      ?.querySelector('button') ?? title.current;
  const refocus = useRefocus(read.data, () => nextFocus());

  if (accountId === undefined || (questions.length === 0 && !notice.notice)) return null;

  const send = async (question: Question, choice: 'keep' | 'sell') => {
    const { question: done } = await requestJson<{ question: Question }>(
      `/api/mock/positions/${question.positionId}/next-day`,
      { method: 'POST', body: { answer: choice, source: 'web' } },
    );
    showStatus(
      `${nameOf(question)}: ${done.status === 'sold' ? 'sold' : choice === 'keep' ? 'kept' : 'sell will fill when the market is open'}`,
    );
  };

  const keep = async (question: Question) => {
    if (busy) return;
    setBusy(true);
    try {
      await send(question, 'keep');
    } catch (cause) {
      showError(cause, 'Could not save the answer');
    } finally {
      setBusy(false);
      refocus.mark();
      void refreshReads(client, mockKey);
    }
  };

  const reviewSale = async (question: Question, button: HTMLButtonElement) => {
    if (busy) return;
    setBusy(true);
    // The question opens at 08:30, before the market: without an order book the answer can still be given.
    const bid = await requestJson<{ bids: { price: string }[] }>(
      `/api/mock/quotes/${question.security.id}`,
    ).then(
      (quote) => quote.bids[0]?.price,
      () => undefined,
    );
    setBusy(false);
    notice.clear();
    returnFocus.current = button;
    setSelling({ question, bid });
  };

  const sell = async () => {
    if (!selling) return;
    try {
      await send(selling.question, 'sell');
      returnFocus.current = nextFocus(selling.question.id);
      setSelling(undefined);
    } catch (cause) {
      // A refusal (already answered, closed at 15:00) closes the dialog so the reason shows on the card. After a lost
      // answer it stays open: pressing again cannot sell twice, the server takes one answer a day.
      if (cause instanceof RequestError && cause.status !== undefined && cause.status < 500) {
        setSelling(undefined);
        showError(cause, 'Could not save the answer');
      } else {
        showError(
          `${cause instanceof Error ? cause.message : 'Could not save the answer'}. The answer may have been saved, so check the question`,
        );
      }
      throw cause;
    } finally {
      void refreshReads(client, mockKey);
    }
  };

  return (
    <Card
      id={keepOrSellAnchor}
      aria-labelledby="mock-keep-or-sell-title"
      // Clear of the sticky top bar when the page opens at this card.
      className="scroll-mt-20"
    >
      <CardHeader>
        <CardTitle
          asHeading="h2"
          id="mock-keep-or-sell-title"
          ref={title}
          tabIndex={-1}
          className="outline-none"
        >
          Keep or sell
        </CardTitle>
        <CardDescription>
          Asked each trading morning for every long hold. With no answer by 15:00 the position is
          kept.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Notice id="mock-keep-or-sell-notice" notice={notice.notice} />
        <ul ref={list} aria-label="Keep or sell questions" className="flex flex-col gap-2">
          {questions.map((question) => (
            <li
              key={question.id}
              aria-label={nameOf(question)}
              className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1">
                <span lang={langOf(nameOf(question))} className="text-body font-medium">
                  {nameOf(question)}
                </span>
                <span className="text-body-sm text-muted-foreground">
                  {sharesOf(question.quantity)} bought at ₩{formatDecimal(question.buy.price)} (
                  {formatWon(question.buy.amountKrw)})
                </span>
              </div>
              {question.status === 'open' ? (
                <div
                  role="group"
                  aria-label={`${nameOf(question)} answer`}
                  data-question={question.id}
                  className="flex gap-2"
                >
                  <Button
                    type="button"
                    variant="outline"
                    aria-disabled={busy || undefined}
                    onClick={() => void keep(question)}
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    aria-disabled={busy || undefined}
                    onClick={(event) => void reviewSale(question, event.currentTarget)}
                  >
                    Sell
                  </Button>
                </div>
              ) : (
                <Badge variant="secondary">{statusText[question.status]}</Badge>
              )}
            </li>
          ))}
        </ul>
        <ConfirmDialog
          title={
            selling
              ? `Sell ${sharesOf(selling.question.quantity)} of ${nameOf(selling.question)}`
              : 'Sell'
          }
          description={
            selling ? (
              <span className="flex flex-col gap-1">
                <span>
                  {selling.bid
                    ? `The best bid is ₩${formatDecimal(selling.bid)} now.`
                    : 'There is no live price right now.'}
                </span>
                <span>
                  The whole position sells at the best bid of that moment, or once the market is
                  open. This answer cannot be changed today.
                </span>
              </span>
            ) : undefined
          }
          confirmLabel="Sell"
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
