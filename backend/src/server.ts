import { Pool } from 'pg';
import { PgBoss } from 'pg-boss';

import { createApp } from './app.js';
import { baseRateSourceFromEnv, benchmarkQueue } from './benchmark-fetch.js';
import { kakaoConfigFromEnv } from './kakao/api.js';
import { comparisonFor } from './kakao/comparison.js';
import { kakaoDailySummaryQueue } from './kakao/daily-summary.js';
import { notifyDayTradeSales } from './kakao/day-trade-events.js';
import { notifyExpiredSales, notifyLongHoldQuestions } from './kakao/long-hold-events.js';
import { createNotifier } from './kakao/notifier.js';
import { notifyPickBought } from './kakao/pick-events.js';
import { createKakaoService } from './kakao/service.js';
import { skillConfigFromEnv } from './kakao/skill.js';
import { dayTradeQueue } from './mock/day-trade.js';
import { longHoldQueue } from './mock/long-hold.js';
import { snapshotOpenAccount } from './mock/snapshots.js';
import { logNewsEvent, newsQueue, newsSourceFromEnv } from './news/index.js';
import {
  claudeFromEnv,
  logPickEvent,
  pickBuyDeps,
  pickBuyQueue,
  type PickDeps,
  pickQueue,
} from './picks/index.js';
import {
  liveSourceFromEnv,
  logPriceEvent,
  PRICE_QUEUE,
  priceQueue,
  sourcesFromEnv,
} from './prices/index.js';
import { HOLIDAY_QUEUE, holidayQueue } from './prices/krx-calendar.js';
import { serviceDate } from './routes/shared.js';
import { backgroundJobs, shutdownOnce } from './runtime.js';
import { listenHost, sharedAuth } from './standard/auth.js';
import { createPool } from './standard/db.js';
import { jobBossOptions, jobsModeFromEnv, startJobs } from './standard/jobs.js';
import { accessFromEnv, LOCAL_USER_ID, scopedPool } from './user-scope.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
// createPool adds the error listeners: a lost connection, idle or inside a transaction, is logged, not a crash.
const pool = createPool(new Pool({ connectionString: databaseUrl }));
const port = Number(process.env['PORT'] ?? 3113);
// The shared sign-in: open without AUTH_INTERNAL_URL only in explicit local mode (#667).
const auth = sharedAuth();
// #26 Row-level security shows each request only its user's rows. The jobs, the Kakao connection and the Kakao skill have no
// signed-in user, so they act for the owner (OWNER_USER_ID, the owner's shared-auth id) until they are made multi-user.
const ownerUserId = process.env['OWNER_USER_ID'] || (auth ? undefined : LOCAL_USER_ID);
if (!ownerUserId)
  throw new Error(
    "OWNER_USER_ID is required when the shared sign-in is on (the owner's shared-auth user id)",
  );
const ownerPool = scopedPool(pool, ownerUserId);
// Until the database role is subject to row-level security, only the owner may use the API (a local run has no sign-in).
const access = auth ? await accessFromEnv(pool) : undefined;
const prices = sourcesFromEnv();
const kis = liveSourceFromEnv();
const news = newsSourceFromEnv();
const claude = claudeFromEnv();
// #311 Without the Kakao settings the card says it is not set up; the web app is KAKAO_APP_URL, or the redirect URI's origin when both share one.
const kakaoConfig = kakaoConfigFromEnv();
const kakao = {
  service: createKakaoService(ownerPool, { config: kakaoConfig }),
  appUrl: kakaoConfig ? (kakaoConfig.appUrl ?? new URL(kakaoConfig.redirectUri).origin) : undefined,
};
// #313 Every event (pick, sale, question, daily summary) goes out through this one notifier.
const notifier = createNotifier(kakao.service, { link: kakao.appUrl });
// #308 The daily pick: Claude plus the all-in buy. Without an Anthropic key there is none. #313 The buy goes to KakaoTalk once it is saved.
const pick: PickDeps | undefined = claude
  ? {
      claude,
      ...pickBuyDeps(ownerPool, kis, () => new Date()),
      onBought: (pickId) => notifyPickBought(ownerPool, notifier, pickId, logPickEvent),
      log: logPickEvent,
    }
  : undefined;
// PRICE_JOBS=off still works (the old switch); JOBS_MODE=off|send is the shared one.
const mode = process.env['PRICE_JOBS'] === 'off' ? 'off' : jobsModeFromEnv();
const jobs = backgroundJobs(mode);
// The shared sign-in: open without AUTH_INTERNAL_URL only in explicit local mode (#667), which also keeps the
// listener on 127.0.0.1 (listenHost) so another machine on the network cannot reach the open API.
const host = listenHost(auth !== undefined);
const server = createApp(pool, {
  auth,
  access,
  jobsStatus: jobs.status,
  prices,
  priceLog: logPriceEvent,
  kis,
  news,
  newsLog: logNewsEvent,
  pick,
  kakao,
  kakaoSkill: { config: skillConfigFromEnv() },
  skillUserId: ownerUserId,
  meSummaryToken: process.env['ME_SUMMARY_TOKEN'],
  toolsPublicKey: process.env['AI_TOOLS_PUBLIC_KEY'],
}).listen(port, host, () => console.log(`API http://${host}:${port}`));
// Jobs start after the API listens; a start-up failure is logged and the API keeps serving, and a failed start is
// retried with a new PgBoss a few times (runtime.ts START_RETRY_DELAYS_MS).
void jobs.start(
  () => new PgBoss(jobBossOptions(databaseUrl)),
  (boss) =>
    startJobs(
      boss,
      [
        // After each daily fetch the open mock account's value is saved for the return chart (#54).
        priceQueue(ownerPool, prices, logPriceEvent, (now) => snapshotOpenAccount(ownerPool, now)),
        // #306 Economy headlines at 07:30 on weekdays, for the daily pick.
        newsQueue(ownerPool, news, logNewsEvent),
        // #308 Claude's pick at 08:00 on weekdays, after the news fetch.
        pickQueue(ownerPool, pick),
        // #138 The all-in buy of that pick, tried every minute from the 09:00 open until it has an order.
        pickBuyQueue(ownerPool, pick),
        // #294 The Bank of Korea base rate for the deposit comparison.
        benchmarkQueue(ownerPool, baseRateSourceFromEnv(), logPriceEvent),
        // #309 Day trades are sold at +5% or -3% every minute during market hours.
        dayTradeQueue(ownerPool, kis, () => serviceDate(), {
          log: logPriceEvent,
          // #313 Each sale goes to KakaoTalk once it is saved.
          onSold: (sold) =>
            notifyDayTradeSales(ownerPool, notifier, sold, serviceDate(), logPriceEvent),
        }),
        // #313 The account summary to KakaoTalk once a day after the close.
        kakaoDailySummaryQueue(ownerPool, notifier, kakao.service, undefined, {
          // #294 The deposit, Buffett and Renaissance returns over the account's own period.
          comparison: (accountId, day) => comparisonFor(ownerPool, accountId, day),
          // lastPrice works after the close too (it is the day's close then); when KIS cannot answer, the stored close is used.
          livePrice: kis ? async (symbol) => (await kis.lastPrice(symbol)).price : undefined,
        }),
        // #310 The morning keep-or-sell question of each long hold.
        // #313 Each morning question also goes to KakaoTalk, with the live price when KIS answers.
        longHoldQueue(
          ownerPool,
          kis,
          undefined,
          (positionIds) => {
            // Not awaited: one live quote and one send per position can take many seconds each, and the next minute's
            // tick (the 09:00 sales) must not wait for them. The notify function never throws.
            void notifyLongHoldQuestions(
              ownerPool,
              notifier,
              positionIds,
              kis ? async (symbol) => (await kis.lastPrice(symbol)).price : undefined,
              logPriceEvent,
            );
            return Promise.resolve();
          },
          {
            log: logPriceEvent,
            // #159 A queued sale that never filled goes to KakaoTalk; not awaited, for the same reason.
            onExpired: (positionIds) => {
              void notifyExpiredSales(ownerPool, notifier, positionIds, logPriceEvent);
              return Promise.resolve();
            },
          },
        ),
        // #321 The KRX holiday calendar, read from KIS about monthly.
        holidayQueue(ownerPool, kis, logPriceEvent),
      ],
      { mode },
    ),
  // A server that was off at 12:00 fetches once when it starts; the handler skips it when nothing is due.
  // No key: a `singleton` queue allows one running job per key, so a keyed job could overlap the cron's job.
  (started) => Promise.all([started.send(PRICE_QUEUE, {}), started.send(HOLIDAY_QUEUE, {})]),
);
const shutdown = shutdownOnce(server, jobs, pool);
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
