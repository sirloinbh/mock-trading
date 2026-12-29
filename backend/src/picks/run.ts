import { DatabaseError, type Pool } from 'pg';

import { serviceDate } from '../standard/http.js';
import { buyKeyOf } from './buy.js';
import type { ClaudeClient } from './claude.js';
import { answerSchema, buildPrompt, parseAnswer, systemPrompt } from './prompt.js';
import {
  activeKoreanSecurity,
  newsForPick,
  orderIdOfKey,
  pickOfDay,
  type PickRow,
  type RunStatus,
  savePick,
  saveRun,
  setPickOrder,
} from './store.js';

// #308 The daily pick in two steps (#138). `makePick`: read the headlines, ask Claude, check its answer, store the pick.
// `buyTodaysPick`: buy the stored pick, once the market is open. The manual run (`runDailyPick`) does both at once.

type PickLog = (event: Record<string, unknown>) => void;

/** What the run needs from outside: the model client and the all-in buy (#307). */
export type PickDeps = {
  claude: ClaudeClient;
  /** True when a v2 position is already open: the run is skipped. */
  hasOpenPosition: () => Promise<boolean>;
  /** Places the all-in buy for the pick and returns the order id. It must be safe to call again for one pick. */
  buy: (pick: { pickId: number; securityId: number; day: string }) => Promise<number>;
  /** Called once the buy is saved (#313: the KakaoTalk message). It must not throw. */
  onBought?: (pickId: number) => Promise<void>;
  log: PickLog;
};

type NoPick =
  | { status: 'skipped_open_position' }
  | { status: 'no_news' }
  | { status: 'no_valid_pick'; problem: string };

type BuyOutcome = { orderId: number | null; buyError: string | null };

export type PickResult =
  NoPick | ({ status: 'picked' | 'already_picked'; pickId: number } & BuyOutcome);

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The reason for the card: the app's own messages, but not the text of a database error. */
const reasonOf = (error: unknown) =>
  error instanceof DatabaseError ? 'An unexpected server error occurred' : messageOf(error);

/** Saves the state of the day's run for the card (#155). It never throws: a pick or a buy must not depend on it. */
export async function recordRun(
  pool: Pool,
  log: PickLog,
  day: string,
  status: RunStatus,
  reason: string | null = null,
) {
  try {
    await saveRun(pool, day, status, reason);
  } catch (error) {
    log({ event: 'pick_run_not_saved', day, status, message: messageOf(error) });
  }
}

/**
 * Buys a stored pick and links the order; null when another position is open. The buy and the link are two writes, so
 * an earlier run may have bought without linking: that order is looked up first, before its own open position would
 * make this run skip.
 */
async function buyStored(
  pool: Pool,
  deps: PickDeps,
  pick: Pick<PickRow, 'id' | 'security_id' | 'pick_date'>,
): Promise<BuyOutcome | null> {
  const pickId = pick.id;
  const placed = await orderIdOfKey(pool, buyKeyOf(pickId));
  const day = pick.pick_date;
  if (placed === undefined && (await deps.hasOpenPosition())) {
    await recordRun(pool, deps.log, day, 'buy_skipped_open_position');
    return null;
  }
  let orderId: number;
  let linked: boolean;
  try {
    orderId =
      placed ?? (await deps.buy({ pickId, securityId: pick.security_id, day: pick.pick_date }));
    linked = await setPickOrder(pool, pickId, orderId);
  } catch (error) {
    deps.log({ event: 'pick_buy_failed', pickId, message: messageOf(error) });
    await recordRun(pool, deps.log, day, 'buy_failed', reasonOf(error));
    return { orderId: null, buyError: messageOf(error) };
  }
  await recordRun(pool, deps.log, day, 'bought');
  // After the buy is saved and outside the try above: a message that fails must never turn a saved buy into a failed
  // one. Only the run that linked the order sends: a run that overlapped it (same order, same request key) does not,
  // so a pick is messaged at most once. A crash between the link and the send loses the message, never doubles it.
  if (!linked) return { orderId, buyError: null };
  try {
    await deps.onBought?.(pickId);
  } catch (error) {
    deps.log({ event: 'pick_notify_failed', pickId, message: messageOf(error) });
  }
  return { orderId, buyError: null };
}

/**
 * Makes and stores the pick for the service date of `now`; it buys nothing. Claude's answer must name headlines that
 * exist and an active Korean security; otherwise it is asked once more with the reason. A day that already has a pick
 * keeps it, so a retry never makes a second one.
 */
export async function makePick(
  pool: Pool,
  deps: PickDeps,
  now: Date,
): Promise<NoPick | { status: 'picked' | 'already_picked'; pickId: number }> {
  const day = serviceDate(now);
  const existing = await pickOfDay(pool, day);
  if (existing) return { status: 'already_picked', pickId: existing.id };
  if (await deps.hasOpenPosition()) {
    await recordRun(pool, deps.log, day, 'skipped_open_position');
    return { status: 'skipped_open_position' };
  }
  const news = await newsForPick(pool, day);
  if (news.length === 0) {
    await recordRun(pool, deps.log, day, 'no_news');
    return { status: 'no_news' };
  }
  const known = new Set(news.map((item) => item.id));

  let problem = '';
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const answer = await deps.claude
      .complete({
        system: systemPrompt,
        user: buildPrompt(news, attempt === 1 ? undefined : problem),
        schema: answerSchema,
      })
      .catch(async (error: unknown) => {
        await recordRun(pool, deps.log, day, 'no_valid_pick', 'Claude could not be reached');
        throw error;
      });
    const parsed = parseAnswer(answer.text);
    if ('problem' in parsed) {
      problem = parsed.problem;
    } else {
      const ids = parsed.answer.newsIds.filter((id) => known.has(id));
      const security = await activeKoreanSecurity(pool, parsed.answer.stockCode);
      if (ids.length === 0) problem = 'newsIds must name ids from the given headlines';
      else if (!security) problem = `${parsed.answer.stockCode} is not an active Korean stock code`;
      else {
        const pickId = await savePick(pool, {
          day,
          newsItemIds: [...new Set(ids)],
          storyTitle: parsed.answer.storyTitle,
          storySummary: parsed.answer.storySummary,
          economicEffect: parsed.answer.economicEffect,
          reasoning: parsed.answer.reasoning,
          securityId: security.id,
          model: answer.model,
          raw: answer.raw,
        });
        if (pickId === null) {
          // Another run stored the day's pick between the check above and now.
          const stored = await pickOfDay(pool, day);
          return { status: 'already_picked', pickId: stored?.id ?? 0 };
        }
        await recordRun(pool, deps.log, day, 'picked');
        deps.log({ event: 'pick_saved', day, pickId, symbol: security.symbol, attempt });
        return { status: 'picked', pickId };
      }
    }
    deps.log({ event: 'pick_rejected', day, attempt, problem });
  }
  await recordRun(pool, deps.log, day, 'no_valid_pick', problem);
  return { status: 'no_valid_pick', problem };
}

export type BuyResult =
  | { status: 'no_pick' | 'already_bought' | 'skipped_open_position' }
  | { status: 'bought'; pickId: number; orderId: number }
  | { status: 'failed'; pickId: number; buyError: string };

/** Buys the pick of the service date of `now` when it has no order yet. Safe to call again: a pick is bought once. */
export async function buyTodaysPick(pool: Pool, deps: PickDeps, now: Date): Promise<BuyResult> {
  const pick = await pickOfDay(pool, serviceDate(now));
  if (!pick) return { status: 'no_pick' };
  if (pick.order_id !== null) return { status: 'already_bought' };
  const outcome = await buyStored(pool, deps, pick);
  if (!outcome) return { status: 'skipped_open_position' };
  return outcome.orderId === null
    ? { status: 'failed', pickId: pick.id, buyError: outcome.buyError ?? 'Unknown error' }
    : { status: 'bought', pickId: pick.id, orderId: outcome.orderId };
}

/** The manual run: makes the pick when the day has none, then buys it. Outside market hours only the buy fails. */
export async function runDailyPick(pool: Pool, deps: PickDeps, now: Date): Promise<PickResult> {
  const made = await makePick(pool, deps, now);
  if (!('pickId' in made)) return made;
  const pick = await pickOfDay(pool, serviceDate(now));
  if (!pick) throw new Error('The stored pick no longer exists');
  const base = { status: made.status, pickId: pick.id };
  if (pick.order_id !== null) return { ...base, orderId: pick.order_id, buyError: null };
  const outcome = await buyStored(pool, deps, pick);
  return outcome ? { ...base, ...outcome } : { status: 'skipped_open_position' };
}
