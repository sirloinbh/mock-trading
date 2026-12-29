import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { noteLimit } from '../../shared/contract';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { EmptyState } from './components/ui/empty-state';
import { Label } from './components/ui/label';
import { Notice } from './components/ui/notice';
import { Skeleton } from './components/ui/skeleton';
import { Textarea } from './components/ui/textarea';
import { formatWon, langOf, sharesOf } from './format';
import { type RequestError, requestJson } from './lib/api';
import { errorText, useNotice } from './lib/use-notice';
import { mockKey, mockKeys } from './mock-query';
import { refreshReads, useLoadError } from './query-reads';

// #40 The journal is a timeline grouped by day. Both notes are edited in place and saved when the field loses
// focus, with a Saving and Saved indicator; the result is a badge whose text carries the sign and the word.
// #293 Trade journal: every order with the reason written when it was placed, a later review note, and the
// result so far. The server works out the result (SQL numeric); this screen only shows it and saves notes.

type Entry = {
  id: number;
  security: { id: number; symbol: string; name: string | null };
  side: 'buy' | 'sell';
  quantity: string;
  amountKrw: number;
  note: string | null;
  reviewNote: string | null;
  createdAt: string;
  result: { kind: 'realized' | 'current'; gainKrw: number } | null;
};
type Page = { entries: Entry[]; hasMore: boolean };

const securityName = (security: { symbol: string; name: string | null }) =>
  security.name ?? security.symbol;

/** "+₩20,000" or "-₩1,234": the sign is part of the text, so the result is not shown by colour alone. */
function signedWon(amount: number) {
  return amount > 0 ? `+${formatWon(amount)}` : formatWon(amount);
}

function resultText(result: Entry['result'], side: Entry['side']) {
  if (!result) {
    return side === 'sell' ? 'No result for this sale yet' : 'No result yet (no saved close)';
  }
  return result.kind === 'realized'
    ? `Realized ${signedWon(result.gainKrw)}`
    : `If sold at the latest close ${signedWon(result.gainKrw)}`;
}

type NoteField = 'note' | 'reviewNote';

/**
 * A note edited where it is read: it saves when the field loses focus and the text changed. Text typed while a save
 * is running is saved right after it, and a newer note from the server replaces the text while nothing is unsaved (#148).
 */
function InlineNote({
  id,
  label,
  saved,
  onSave,
}: {
  id: string;
  label: string;
  saved: string | null;
  onSave: (text: string) => Promise<unknown>;
}) {
  const savedText = saved ?? '';
  const [text, setText] = useState(savedText);
  // The text the server is known to have: the last one loaded or sent. `text` differs from it while an edit is unsaved.
  const [stored, setStored] = useState(savedText);
  const [seen, setSeen] = useState(savedText);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | { error: string }>('idle');
  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
  }, [text]);

  if (savedText !== seen && state !== 'saving') {
    setSeen(savedText);
    if (text === stored) {
      setText(savedText);
      setStored(savedText);
    }
  }

  const save = async () => {
    if (state === 'saving') return;
    if (text === stored) {
      // An edit was undone after a newer note arrived: show the newer one.
      setText(savedText);
      setStored(savedText);
      return;
    }
    let sending = text;
    for (;;) {
      if (sending.length > noteLimit) {
        setState({
          error: `Keep each note to ${noteLimit.toLocaleString('en-US')} characters or fewer`,
        });
        return;
      }
      setState('saving');
      try {
        await onSave(sending);
      } catch (cause) {
        setState({ error: errorText(cause, 'Could not save the note') });
        return;
      }
      setStored(sending);
      if (latest.current === sending) break;
      sending = latest.current;
    }
    setState('saved');
  };
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={text}
        limit={noteLimit}
        placeholder="No note"
        onChange={(event) => {
          setText(event.target.value);
          if (state !== 'saving') setState('idle');
        }}
        onBlur={() => void save()}
      />
      <p role="status" className="min-h-5 text-caption text-muted-foreground">
        {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : ''}
      </p>
      {typeof state === 'object' ? (
        <p role="alert" className="text-body-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}

/** The service-time day of an order, YYYY-MM-DD. */
const dayOf = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(iso));
const timeOf = (iso: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));

function ResultBadge({ result, side }: { result: Entry['result']; side: Entry['side'] }) {
  const variant =
    !result || result.gainKrw === 0 ? 'outline' : result.gainKrw > 0 ? 'success' : 'destructive';
  return <Badge variant={variant}>{resultText(result, side)}</Badge>;
}

/** The entries grouped by service day, newest day first, in the order they came. */
function days(entries: Entry[]) {
  const groups: { day: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const day = dayOf(entry.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}

/** Reloads the loaded pages with every mock change (`mockKey`); "Load more" continues from the oldest entry shown. */
export function MockJournal({ accountId }: { accountId: number }) {
  const client = useQueryClient();
  const notice = useNotice();
  const { clear } = notice;
  const path = `/api/mock/accounts/${accountId}/orders/journal`;
  const read = useInfiniteQuery<
    Page,
    RequestError,
    InfiniteData<Page, number | undefined>,
    ReturnType<typeof mockKeys.journal>,
    number | undefined
  >({
    queryKey: mockKeys.journal(accountId),
    queryFn: ({ pageParam, signal }) =>
      requestJson<Page>(pageParam === undefined ? path : `${path}?before=${pageParam}`, { signal }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.hasMore ? last.entries.at(-1)?.id : undefined),
  });
  useLoadError(
    read.error,
    notice,
    read.isFetchNextPageError ? 'Could not load more of the journal' : 'Could not load the journal',
  );
  const page = read.data && {
    entries: read.data.pages.flatMap((p) => p.entries),
    hasMore: read.data.pages.at(-1)?.hasMore ?? false,
  };
  const loadingMore = read.isFetchingNextPage;

  // The saved note goes straight into the cached row, then every mock read loads again.
  const saveNote = useMutation<
    unknown,
    RequestError,
    { entry: Entry; field: NoteField; text: string }
  >({
    mutationFn: ({ entry, field, text }) =>
      requestJson(`/api/mock/accounts/${accountId}/orders/${entry.id}/notes`, {
        method: 'PATCH',
        // Only the edited note: the other one may be older here than on the server (#148).
        body: { [field]: text },
      }),
    onSuccess: (_done, { entry, field, text }) => {
      client.setQueryData<InfiniteData<Page, number | undefined>>(
        mockKeys.journal(accountId),
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((p) => ({
              ...p,
              entries: p.entries.map((e) =>
                e.id === entry.id ? { ...e, [field]: text || null } : e,
              ),
            })),
          },
      );
      void refreshReads(client, mockKey);
    },
  });

  const loadMore = () => {
    if (!page?.entries.length || loadingMore) return;
    clear();
    void read.fetchNextPage();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle asHeading="h2" id="mock-journal-title">
          Trade journal
        </CardTitle>
        <CardDescription>
          The reason behind each order next to how it turned out. Add a note to look back later.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Notice id="mock-journal-notice" notice={notice.notice} />
        {!page ? (
          notice.notice?.kind === 'error' ? null : (
            <div role="status" aria-label="Loading the journal" className="flex flex-col gap-2">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          )
        ) : page.entries.length === 0 ? (
          <EmptyState
            headingLevel="h3"
            title="No trades yet."
            description="Each order you place shows up here with the reason you wrote and how it turned out."
          />
        ) : (
          <>
            {days(page.entries).map(({ day, entries }) => (
              <section key={day} aria-label={day} className="flex flex-col gap-3">
                <h3 className="text-body-sm font-semibold">{day}</h3>
                <ol
                  aria-label={`Trades on ${day}`}
                  className="ml-2 flex flex-col gap-4 border-l pl-5"
                >
                  {entries.map((entry) => (
                    <li key={entry.id} className="relative flex flex-col gap-2">
                      <span
                        aria-hidden
                        className="absolute top-2 -left-[1.6rem] size-2 rounded-full bg-border"
                      />
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold">
                          {entry.side === 'buy' ? 'Buy' : 'Sell'}
                        </span>
                        <span className="font-medium">
                          <span lang={langOf(securityName(entry.security))}>
                            {securityName(entry.security)}
                          </span>{' '}
                          {sharesOf(entry.quantity)}
                        </span>
                        <span className="text-body-sm text-muted-foreground">
                          {timeOf(entry.createdAt)}
                        </span>
                      </div>
                      <p className="flex flex-wrap items-center gap-2 text-body-sm tabular-nums">
                        {formatWon(entry.amountKrw)}
                        <ResultBadge result={entry.result} side={entry.side} />
                      </p>
                      <InlineNote
                        id={`journal-${entry.id}-note`}
                        label="Why I placed this order"
                        saved={entry.note}
                        onSave={(text) => saveNote.mutateAsync({ entry, field: 'note', text })}
                      />
                      <InlineNote
                        id={`journal-${entry.id}-review`}
                        label="Looking back"
                        saved={entry.reviewNote}
                        onSave={(text) =>
                          saveNote.mutateAsync({ entry, field: 'reviewNote', text })
                        }
                      />
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {page.hasMore ? (
              <Button
                type="button"
                variant="outline"
                aria-busy={loadingMore || undefined}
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
