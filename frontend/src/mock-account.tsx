import { type FormEvent, useRef, useState } from 'react';

import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { ConfirmDialog } from './components/ui/confirm-dialog';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Notice } from './components/ui/notice';
import { parseAmount } from './form-rules';
import { formatDateTime, formatWon } from './format';
import { RequestError } from './lib/api';
import { apiKey, type ApiRequest, useApiMutation, useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { MockHoldings } from './mock-holdings';
import { mockKey, mockKeys } from './mock-query';
import { useLoadError, useReadsReload } from './query-reads';
import { useRefocus } from './use-refocus';

// #50 Mock trading account. Virtual won only, never added to the ledger or portfolio totals.
// One open account; resetting keeps the old one as a closed record (2026-11-03 decision).
// Holdings and returns (#53) show inside the account card; orders are placed from a security's detail (#52). The
// returns over time, the journal, the history and the previous accounts are in mock-records.tsx (#152).

type Account = {
  id: number;
  initialCashKrw: number;
  cashKrw: number;
  createdAt: string;
  closedAt: string | null;
};
type State = { account: Account | null; closedAccounts: Account[] };

const accountsPath = '/api/mock/accounts';
const defaultAmount = '10,000,000';

const grouped = (amount: number) => new Intl.NumberFormat('en-US').format(amount);

/**
 * The account reloads with every mock change (`mockKey`, #213): an order here or in a security's detail changes its
 * cash, and creating or resetting the account reloads its cards.
 */
export function MockAccount() {
  const read = useApiQuery<State>(mockKeys.accounts(), accountsPath);
  const state = read.data;
  const [createAmount, setCreateAmount] = useState(defaultAmount);
  const [resetAmount, setResetAmount] = useState(defaultAmount);
  const [invalid, setInvalid] = useState<'create' | 'reset' | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const accountTitle = useRef<HTMLHeadingElement>(null);
  const createInput = useRef<HTMLInputElement>(null);
  const notice = useNotice();
  const { error: showError, status: showStatus } = notice;
  // #154 Why a reset was refused, next to its button: the notice above the card is out of view there on a phone.
  const resetNotice = useNotice();
  // The same read as the Positions card (`MockPositions`). While it loads or fails Reset stays on: the server refuses.
  const accountId = state?.account?.id;
  const positions = useApiQuery<{ positions: { closedAt: string | null }[] }>(
    apiKey('/api/mock', 'accounts', accountId, 'positions'),
    `/api/mock/accounts/${accountId}/positions`,
    { enabled: accountId !== undefined },
  );
  const holdsPosition =
    positions.data?.positions.some((position) => position.closedAt === null) ?? false;
  const explained = useLoadError(read.error, notice, 'Could not load the mock trading account');
  const reloadMock = useReadsReload(mockKey);
  // Every mock read loads again; a failure of the account read is left to the caller to word.
  const load = () => reloadMock<State>(mockKeys.accounts, explained);
  const write = useApiMutation<unknown, ApiRequest>((request) => request);

  // The account the reset amount was filled in for. A reload after an order keeps what was typed (#197);
  // only the first load or another account (a reset, a new account) fills in its starting amount again.
  const [filledFor, setFilledFor] = useState<number | undefined>(undefined);
  if (state?.account && state.account.id !== filledFor) {
    setFilledFor(state.account.id);
    setResetAmount(grouped(state.account.initialCashKrw));
  }

  // When a reload removes the focused control (the create button, the reset button), focus goes to what
  // replaced it: the account heading, or the amount field of the create form.
  const refocus = useRefocus(state, () =>
    state?.account ? accountTitle.current : createInput.current,
  );

  const reload = async (done: string) => {
    // The change is saved even when the reload fails, so this is a note, not an error (#265).
    showStatus(
      (await load()).ok
        ? done
        : `${done}. The account could not be reloaded; reload the page to see it`,
    );
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (saving.current) return;
    const result = parseAmount(createAmount);
    if ('message' in result) {
      setInvalid('create');
      showError(result.message);
      return;
    }
    setInvalid(undefined);
    saving.current = true;
    setBusy(true);
    try {
      try {
        await write.mutateAsync({ path: accountsPath, body: { initialCashKrw: result.amount } });
      } catch (cause) {
        showError(cause);
        // Another tab may have created the account already: show what the server has.
        refocus.mark();
        await load();
        return;
      }
      refocus.mark();
      await reload(`Mock trading account created with ${formatWon(result.amount)}`);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  // Checked before the dialog opens, so the dialog only ever confirms a valid amount.
  const openConfirm = (open: boolean) => {
    if (!open) {
      setConfirming(false);
      return;
    }
    if (holdsPosition) return;
    const result = parseAmount(resetAmount);
    if ('message' in result) {
      setInvalid('reset');
      resetNotice.error(result.message);
      return;
    }
    setInvalid(undefined);
    notice.clear();
    resetNotice.clear();
    setConfirming(true);
  };

  const reset = async (account: Account) => {
    const result = parseAmount(resetAmount);
    if ('message' in result || saving.current) throw new Error('not ready'); // keeps the dialog open
    saving.current = true;
    try {
      try {
        await write.mutateAsync({
          path: `${accountsPath}/${account.id}/reset`,
          body: { initialCashKrw: result.amount },
        });
      } catch (cause) {
        resetNotice.error(cause);
        // Already reset elsewhere (409) or gone (404): show the account the server has now.
        if (cause instanceof RequestError && (cause.status === 409 || cause.status === 404)) {
          // The dialog was about the old account; closing it keeps a second press from resetting the new one.
          setConfirming(false);
          refocus.mark();
          const loaded = await load();
          // The account is gone and its section with it, so the reason moves above the create form.
          if (loaded.ok && !loaded.data?.account) showError(cause);
        }
        throw cause;
      }
      await reload(`Account reset. Starting over with ${formatWon(result.amount)}`);
    } finally {
      saving.current = false;
    }
  };

  const fieldProps = (field: 'create' | 'reset') => ({
    'aria-invalid': invalid === field || undefined,
    'aria-describedby':
      invalid === field
        ? field === 'reset'
          ? 'mock-reset-notice'
          : 'mock-account-notice'
        : undefined,
  });

  const account = state?.account;
  const resetParsed = parseAmount(resetAmount);

  return (
    <div className="flex flex-col gap-6">
      <Notice id="mock-account-notice" notice={notice.notice} />
      {state === undefined ? (
        notice.notice?.kind === 'error' ? null : (
          <p className="text-body-sm text-muted-foreground">Loading the mock trading account</p>
        )
      ) : account ? (
        <Card>
          <CardHeader>
            <CardTitle asHeading="h2" ref={accountTitle} tabIndex={-1} className="outline-none">
              Mock trading account
            </CardTitle>
            <CardDescription>Started on {formatDateTime(account.createdAt)}.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-xl border px-4 py-3">
                <dt className="text-body-sm text-muted-foreground">Cash balance</dt>
                <dd className="text-lg font-semibold tabular-nums">{formatWon(account.cashKrw)}</dd>
              </div>
              <div className="flex flex-col gap-1 rounded-xl border px-4 py-3">
                <dt className="text-body-sm text-muted-foreground">Starting amount</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatWon(account.initialCashKrw)}
                </dd>
              </div>
            </dl>
            {/* Keyed by account, so an open order form and its state never carry over to a reset account. */}
            <MockHoldings key={account.id} accountId={account.id} />
            <section aria-labelledby="mock-reset-title" className="flex flex-col gap-3">
              <h3 id="mock-reset-title" className="text-body font-semibold">
                Start over
              </h3>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex flex-col gap-2 sm:w-64">
                  <Label htmlFor="mock-reset-amount">New starting amount (KRW)</Label>
                  <Input
                    id="mock-reset-amount"
                    inputMode="numeric"
                    autoComplete="off"
                    value={resetAmount}
                    {...fieldProps('reset')}
                    onChange={(event) => {
                      if (invalid === 'reset') setInvalid(undefined);
                      setResetAmount(event.target.value);
                    }}
                  />
                </div>
                <ConfirmDialog
                  title="Reset the mock trading account?"
                  description={`The current account (cash ${formatWon(account.cashKrw)}) is kept as a previous account and can no longer be used.${'amount' in resetParsed ? ` The new account starts with ${formatWon(resetParsed.amount)}.` : ''}`}
                  confirmLabel="Reset"
                  open={confirming}
                  onOpenChange={openConfirm}
                  onConfirm={() => reset(account)}
                  // Empty while the account card is shown, so focus goes back to the reset button. If the
                  // account is gone (404) the create form replaces the card and focus goes to its field.
                  returnFocusRef={createInput}
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      // Not `disabled`: it can still take the focus, so its reason is read out.
                      aria-disabled={holdsPosition || undefined}
                      aria-describedby={
                        holdsPosition ? 'mock-reset-blocked mock-reset-notice' : 'mock-reset-notice'
                      }
                    >
                      Reset
                    </Button>
                  }
                />
              </div>
              {holdsPosition ? (
                <p id="mock-reset-blocked" className="text-body-sm text-muted-foreground">
                  Sell the open position before starting over.
                </p>
              ) : null}
              <Notice id="mock-reset-notice" notice={resetNotice.notice} />
            </section>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle asHeading="h2">Create a mock trading account</CardTitle>
            <CardDescription>
              Create an account with virtual money. You can have only one account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              aria-label="Create a mock trading account"
              onSubmit={(event) => void create(event)}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <div className="flex flex-col gap-2 sm:w-64">
                <Label htmlFor="mock-create-amount">Starting amount (KRW)</Label>
                <Input
                  id="mock-create-amount"
                  ref={createInput}
                  inputMode="numeric"
                  autoComplete="off"
                  value={createAmount}
                  {...fieldProps('create')}
                  onChange={(event) => {
                    if (invalid === 'create') setInvalid(undefined);
                    setCreateAmount(event.target.value);
                  }}
                />
              </div>
              {/* Stays enabled while saving so focus is kept; the ref ignores a second press. */}
              <Button type="submit" aria-busy={busy || undefined}>
                {busy ? 'Creating…' : 'Create account'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
