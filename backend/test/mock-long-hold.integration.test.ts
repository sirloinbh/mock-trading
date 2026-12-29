import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { Pool } from 'pg';

import { longHoldQueue, runLongHoldTick, seoulClock } from '../src/mock/long-hold.js';
import { KisError, type KisSource } from '../src/prices/kis.js';
import { fakeKis } from '../src/prices/kis-fake.js';
import { resetDatabase, withApi } from './helpers.js';
import { testDatabase } from './test-database.js';

// #310 The morning keep-or-sell question of each long hold, with a fake clock.
const url = await testDatabase();

const kis: KisSource = fakeKis(() => new Date('2026-11-25T00:00:00.000Z'));
/** A KST wall time as the Date the app sees: 2026-11-25 08:30 KST is 2026-11-24 23:30 UTC. */
const kst = (text: string) => new Date(`${text.replace(' ', 'T')}:00+09:00`);

type Question = { id: number; positionId: number; status: string; answerSource: string | null };

test('the morning keep-or-sell question against the real database', { skip: !url }, async (t) => {
  const pool = new Pool({ connectionString: url });
  t.after(() => pool.end());

  let accountId = 0;
  let securityId = 0;
  let clock = kst('2026-11-25 08:00');
  const now = () => clock;
  const today = () => seoulClock(clock).date;

  const reset = async () => {
    await resetDatabase(pool);
    const security = await pool.query<{ id: string }>(
      `INSERT INTO securities (market, symbol, name, kind, currency, active)
       VALUES ('KOSPI', '005930', '삼성전자', 'stock', 'KRW', true) RETURNING id`,
    );
    securityId = Number(security.rows[0]!.id);
    const account = await pool.query<{ id: string }>(
      'INSERT INTO mock_accounts (initial_cash_krw, cash_krw, fee_rate) VALUES (10000000, 10000000, 0.00015) RETURNING id',
    );
    accountId = Number(account.rows[0]!.id);
  };
  /** A position bought on `day` (KST) with the given strategy; each costs about 1.4M won (20 shares). */
  const position = async (day: string, strategy: 'undecided' | 'day_trade' | 'long_hold') => {
    const order = await pool.query<{ id: string }>(
      `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency, price_date,
         amount_krw, fee_krw, cash_after_krw, fill_source)
       VALUES ($1, $2, $3, 'buy', 20, 70100, 'KRW', $4, 1402000, 210, 8000000, 'book') RETURNING id`,
      [accountId, securityId, randomUUID(), day],
    );
    await pool.query(
      `INSERT INTO mock_holdings (account_id, security_id, quantity, cost_krw) VALUES ($1, $2, 20, 1402210)
       ON CONFLICT (account_id, security_id) DO UPDATE SET quantity = mock_holdings.quantity + 20,
         cost_krw = mock_holdings.cost_krw + 1402210`,
      [accountId, securityId],
    );
    const made = await pool.query<{ id: string }>(
      `INSERT INTO mock_positions (account_id, security_id, buy_order_id, quantity, strategy, strategy_chosen_at,
         strategy_source, opened_at)
       VALUES ($1, $2, $3, 20, $4, CASE WHEN $4 = 'undecided' THEN NULL ELSE now() END,
         CASE WHEN $4 = 'undecided' THEN NULL ELSE 'web' END, ($5::date + time '10:00') AT TIME ZONE 'Asia/Seoul')
       RETURNING id`,
      [accountId, securityId, order.rows[0]!.id, strategy, day],
    );
    return Number(made.rows[0]!.id);
  };
  const questions = async () =>
    (
      await pool.query<{
        position_id: string;
        question_date: string;
        status: string;
        answer_source: string | null;
      }>(
        'SELECT position_id, question_date::text, status, answer_source FROM mock_position_questions ORDER BY id',
      )
    ).rows;
  const cashOf = async () =>
    Number(
      (
        await pool.query<{ c: string }>('SELECT cash_krw AS c FROM mock_accounts WHERE id = $1', [
          accountId,
        ])
      ).rows[0]!.c,
    );
  let lines: Record<string, unknown>[] = [];
  const tick = (at: string, source: KisSource | undefined = kis) => {
    clock = kst(at);
    lines = [];
    return runLongHoldTick(pool, source, clock, (line) => void lines.push(line));
  };

  await t.test('a long hold of a reset account is never asked about (#114)', async () => {
    await reset();
    await position('2026-11-24', 'long_hold');
    await pool.query('UPDATE mock_accounts SET closed_at = now() WHERE id = $1', [accountId]);
    const asked = await tick('2026-11-25 08:30');
    assert.equal(asked.opened, 0);
    assert.deepEqual(asked.openedPositionIds, []);
    assert.equal((await questions()).length, 0);
  });

  await t.test(
    'asks once at 08:30 for each long hold bought before today, and only those',
    async () => {
      await reset();
      const hold = await position('2026-11-24', 'long_hold');
      await position('2026-11-24', 'day_trade');
      await position('2026-11-24', 'undecided');
      await position('2026-11-25', 'long_hold'); // bought today: not asked yet
      assert.deepEqual(await tick('2026-11-25 08:29'), {
        opened: 0,
        sold: 0,
        closed: 0,
        openedPositionIds: [],
        expiredPositionIds: [],
        failures: [],
      });
      assert.equal((await questions()).length, 0);
      const asked = await tick('2026-11-25 08:30');
      assert.equal(asked.opened, 1);
      assert.deepEqual(
        asked.openedPositionIds,
        [hold],
        'the ids of the questions this tick opened',
      );
      assert.equal((await tick('2026-11-25 08:31')).opened, 0, 'a second tick asks nothing again');
      const rows = await questions();
      assert.deepEqual(
        rows.map((row) => [Number(row.position_id), row.question_date, row.status]),
        [[hold, '2026-11-25', 'open']],
      );
      // The list the screen reads.
      await withApi(
        pool,
        async (call) => {
          const list = await call(`/api/mock/accounts/${accountId}/next-day-questions`);
          const found = list.data['questions'] as Question[];
          assert.deepEqual(
            found.map((q) => [q.positionId, q.status]),
            [[hold, 'open']],
          );
        },
        { today, now, kis },
      );
    },
  );

  await t.test('keep closes the question; answering twice is refused', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    await tick('2026-11-25 08:30');
    clock = kst('2026-11-25 09:10');
    await withApi(
      pool,
      async (call) => {
        const path = `/api/mock/positions/${hold}/next-day`;
        assert.equal((await call(path, { method: 'POST', body: { answer: 'maybe' } })).status, 400);
        assert.equal(
          (
            await call('/api/mock/positions/999/next-day', {
              method: 'POST',
              body: { answer: 'keep' },
            })
          ).status,
          404,
        );
        const kept = await call(path, { method: 'POST', body: { answer: 'keep' } });
        assert.equal(kept.status, 200);
        assert.deepEqual(
          [
            (kept.data['question'] as Question).status,
            (kept.data['question'] as Question).answerSource,
          ],
          ['kept', 'web'],
        );
        const again = await call(path, { method: 'POST', body: { answer: 'sell' } });
        assert.equal(again.status, 409);
        assert.equal(await cashOf(), 10_000_000, 'nothing was sold');
        const open = await pool.query('SELECT 1 FROM mock_positions WHERE closed_at IS NULL');
        assert.equal(open.rowCount, 1);
      },
      { today, now, kis },
    );
    // Asked again the next business day.
    assert.equal((await tick('2026-11-26 08:30')).opened, 1);
  });

  await t.test('sell after 09:00 sells at the best bid with fee and tax, at once', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    await tick('2026-11-25 08:30');
    clock = kst('2026-11-25 09:05');
    await withApi(
      pool,
      async (call) => {
        const sold = await call(`/api/mock/positions/${hold}/next-day`, {
          method: 'POST',
          body: { answer: 'sell', source: 'kakao' },
        });
        assert.equal(sold.status, 200);
        assert.deepEqual(
          [
            (sold.data['question'] as Question).status,
            (sold.data['question'] as Question).answerSource,
          ],
          ['sold', 'kakao'],
        );
        // 20 × 70,000 = 1,400,000; fee round(210) = 210; tax round(2,800) = 2,800.
        assert.equal(await cashOf(), 10_000_000 + 1_400_000 - 210 - 2_800);
        const closed = await pool.query('SELECT 1 FROM mock_positions WHERE closed_at IS NOT NULL');
        assert.equal(closed.rowCount, 1);
      },
      { today, now, kis },
    );
  });

  await t.test('sell before 09:00 waits and is sold by the 09:00 tick', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    await tick('2026-11-25 08:30');
    clock = kst('2026-11-25 08:45');
    await withApi(
      pool,
      async (call) => {
        const queued = await call(`/api/mock/positions/${hold}/next-day`, {
          method: 'POST',
          body: { answer: 'sell' },
        });
        assert.equal((queued.data['question'] as Question).status, 'sell_queued');
        assert.equal(await cashOf(), 10_000_000);
      },
      { today, now, kis },
    );
    assert.equal((await tick('2026-11-25 08:59')).sold, 0);
    assert.equal(await cashOf(), 10_000_000);
    assert.equal((await tick('2026-11-25 09:00')).sold, 1);
    assert.equal(await cashOf(), 10_000_000 + 1_400_000 - 210 - 2_800);
    assert.equal((await questions())[0]!.status, 'sold');
    assert.equal((await tick('2026-11-25 09:01')).sold, 0, 'sold once');
  });

  await t.test('a queued sale that cannot fill waits, then expires at the close', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    const closedKis: KisSource = {
      name: 'CLOSED',
      quote: (symbol) => kis.quote(symbol === '005930' ? '999999' : symbol),
      lastPrice: (symbol) => kis.lastPrice(symbol),
    };
    await tick('2026-11-25 08:30', closedKis);
    clock = kst('2026-11-25 09:30');
    await withApi(
      pool,
      async (call) => {
        const answer = await call(`/api/mock/positions/${hold}/next-day`, {
          method: 'POST',
          body: { answer: 'sell' },
        });
        assert.equal(
          (answer.data['question'] as Question).status,
          'sell_queued',
          'the market could not fill it yet',
        );
      },
      { today, now, kis: closedKis },
    );
    assert.equal((await tick('2026-11-25 10:00', closedKis)).sold, 0);
    assert.equal(await cashOf(), 10_000_000);
    const last = await tick('2026-11-25 15:30', closedKis);
    assert.equal(last.closed, 1);
    assert.deepEqual(last.expiredPositionIds, [hold]);
    assert.deepEqual(
      lines.map((line) => [line['level'], line['event'], line['positionId']]),
      [['error', 'long_hold_sale_expired', hold]],
    );
    assert.equal((await questions())[0]!.status, 'expired');
    const open = await pool.query('SELECT 1 FROM mock_positions WHERE closed_at IS NULL');
    assert.equal(open.rowCount, 1, 'the position is kept');
  });

  await t.test(
    'a queued sale that fails is logged with its reason and stays queued (#159)',
    async () => {
      await reset();
      const first = await position('2026-11-24', 'long_hold');
      const second = await position('2026-11-24', 'long_hold');
      await tick('2026-11-25 08:30');
      await pool.query(
        "UPDATE mock_position_questions SET status = 'sell_queued', answered_at = now(), answer_source = 'web'",
      );
      const failing = (error: Error): KisSource => ({ ...kis, quote: () => Promise.reject(error) });

      // The market not being open is the ordinary wait: no line.
      await tick(
        '2026-11-25 09:00',
        failing(new KisError('market_closed', 'The market is closed, so there is no order book')),
      );
      assert.deepEqual(lines, []);

      const rejected = await tick(
        '2026-11-25 09:01',
        failing(new KisError('bad_key', 'KIS rejected the app key or secret')),
      );
      assert.deepEqual([rejected.sold, rejected.failures], [0, []]);
      assert.deepEqual(
        lines,
        [first, second].map((positionId) => ({
          level: 'warn',
          event: 'long_hold_sell_failed',
          positionId,
          status: 502,
          message: 'The live price service key is not valid',
        })),
      );

      // An error that is no answer of the app does not stop the second sale, and fails the job.
      let calls = 0;
      const broken: KisSource = {
        ...kis,
        quote: (symbol) =>
          (calls += 1) === 1 ? Promise.reject(new Error('boom')) : kis.quote(symbol),
      };
      const run = await tick('2026-11-25 09:02', broken);
      assert.equal(run.sold, 1);
      assert.equal(run.failures.length, 1);
      assert.deepEqual(
        [lines[0]!['level'], lines[0]!['positionId'], lines[0]!['message']],
        ['error', first, 'boom'],
      );
      await assert.rejects(
        async () =>
          longHoldQueue(
            pool,
            failing(new Error('boom')),
            () => kst('2026-11-25 09:03'),
            undefined,
            { log: () => undefined },
          ).handler({}, {} as never),
        /boom/,
      );
      assert.deepEqual(
        (await questions()).map((row) => row.status),
        ['sell_queued', 'sold'],
      );
    },
  );

  await t.test('no answer by 15:00 keeps the position and closes the question', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    await tick('2026-11-25 08:30');
    assert.equal((await tick('2026-11-25 14:59')).closed, 0);
    assert.equal((await tick('2026-11-25 15:00')).closed, 1);
    const [row] = await questions();
    assert.deepEqual([row!.status, row!.answer_source], ['kept', 'auto']);
    clock = kst('2026-11-25 15:01');
    await withApi(
      pool,
      async (call) => {
        const late = await call(`/api/mock/positions/${hold}/next-day`, {
          method: 'POST',
          body: { answer: 'sell' },
        });
        assert.equal(late.status, 409);
      },
      { today, now, kis },
    );
    assert.equal(await cashOf(), 10_000_000);
    // A question that was still open when the server missed 15:00 is closed by the next day's first tick.
    await pool.query(
      "UPDATE mock_position_questions SET status = 'open', answered_at = NULL, answer_source = NULL",
    );
    assert.equal((await tick('2026-11-26 08:00')).closed, 1);
    assert.equal((await questions())[0]!.status, 'kept');
  });

  await t.test('no question on a weekend or a listed holiday', async () => {
    await reset();
    await position('2026-11-24', 'long_hold');
    await pool.query(
      "INSERT INTO krx_holidays (holiday_date, name) VALUES ('2026-11-26', 'Test holiday')",
    );
    assert.equal((await tick('2026-11-26 08:30')).opened, 0, 'holiday');
    assert.equal((await tick('2026-11-28 08:30')).opened, 0, 'Saturday');
    assert.equal((await tick('2026-11-29 08:30')).opened, 0, 'Sunday');
    assert.equal((await tick('2026-11-27 08:30')).opened, 1, 'the next business day');
  });

  await t.test('a position with no question today answers 404', async () => {
    await reset();
    const hold = await position('2026-11-24', 'long_hold');
    clock = kst('2026-11-25 09:10');
    await withApi(
      pool,
      async (call) => {
        const none = await call(`/api/mock/positions/${hold}/next-day`, {
          method: 'POST',
          body: { answer: 'keep' },
        });
        assert.equal(none.status, 404);
      },
      { today, now, kis },
    );
  });
});
