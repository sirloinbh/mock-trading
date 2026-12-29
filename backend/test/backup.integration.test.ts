import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { Pool } from 'pg';

import { BACKUP_TABLES, EXCLUDED_TABLES, unlistedTables } from '../src/backup.js';
import { resetDatabase, withApi } from './helpers.js';
import { testDatabase } from './test-database.js';

// #29 Backup and restore: a round trip keeps every row, and a restore only goes into an empty database.
const url = await testDatabase();

test('backup and restore against the real database', { skip: !url }, async (t) => {
  const pool = new Pool({ connectionString: url });
  t.after(() => pool.end());

  const counts = async () => {
    const result: Record<string, number> = {};
    for (const table of BACKUP_TABLES) {
      const { rows } = await pool.query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`);
      result[table] = Number(rows[0]!.n);
    }
    return result;
  };

  type News = { title: string; link: string; publisher: string | null };
  const pickNews = async (call: Parameters<Parameters<typeof withApi>[1]>[0]) => {
    const { data } = await call('/api/picks?date=2026-11-09');
    const { news } = data['pick'] as { news: News[] };
    return news.map(({ title, link, publisher }) => ({ title, link, publisher }));
  };
  const addNews = (title: string) =>
    pool.query(
      `INSERT INTO news_items (link, title, publisher, published_at, query, fetched_date)
       VALUES ('https://n.test/' || $1::text, $1, 'n.test', now(), 'q', '2026-11-09')`,
      [title],
    );

  const seed = async () => {
    await resetDatabase(pool);
    // The pick below cites id 1.
    await addNews('Cited');
    const security = await pool.query<{ id: string }>(
      `INSERT INTO securities (market, symbol, name, kind, currency, active)
       VALUES ('KOSPI', '005930', 'Samsung', 'stock', 'KRW', true) RETURNING id`,
    );
    const securityId = Number(security.rows[0]!.id);
    await pool.query(
      `INSERT INTO security_prices (security_id, trade_date, close, currency, source)
       VALUES ($1, '2026-11-06', 70000, 'KRW', 'T')`,
      [securityId],
    );
    const account = await pool.query<{ id: string }>(
      'INSERT INTO mock_accounts (initial_cash_krw, cash_krw) VALUES (10000000, 10000000) RETURNING id',
    );
    const accountId = Number(account.rows[0]!.id);
    let orderId = 0;
    await withApi(
      pool,
      async (call) => {
        const placed = await call(`/api/mock/accounts/${accountId}/orders`, {
          method: 'POST',
          body: {
            securityId,
            side: 'buy',
            quantity: '10',
            requestKey: randomUUID(),
            expectedPrice: '70000',
            expectedPriceDate: '2026-11-06',
            expectedFxRate: null,
            note: 'Why I bought',
          },
        });
        assert.equal(placed.status, 201);
        orderId = (placed.data as { order: { id: number } }).order.id;
        const noted = await call(`/api/mock/accounts/${accountId}/orders/${orderId}/notes`, {
          method: 'PATCH',
          body: { reviewNote: 'Looking back' },
        });
        assert.equal(noted.status, 200);
      },
      { today: () => '2026-11-09' },
    );
    const position = await pool.query<{ id: string }>(
      `INSERT INTO mock_positions (account_id, security_id, buy_order_id, quantity)
       VALUES ($1, $2, $3, 10) RETURNING id`,
      [accountId, securityId, orderId],
    );
    await pool.query(
      `INSERT INTO mock_position_questions (position_id, question_date) VALUES ($1, '2026-11-10')`,
      [position.rows[0]!.id],
    );
    await pool.query(
      `INSERT INTO daily_picks (pick_date, news_item_ids, story_title, story_summary, economic_effect, reasoning,
         security_id, model, raw_response, order_id)
       VALUES ('2026-11-09', ARRAY[1], 'Story', 'Summary', 'Effect', 'Reason', $1, 'm', '{}'::jsonb, $2)`,
      [securityId, orderId],
    );
  };

  await t.test('every table is in the backup list or the excluded list', async () => {
    await resetDatabase(pool);
    assert.deepEqual(await unlistedTables(pool), []);
    assert.equal(
      new Set([...BACKUP_TABLES, ...EXCLUDED_TABLES]).size,
      BACKUP_TABLES.length + EXCLUDED_TABLES.length,
    );
    // A table nobody listed is named, so the backup refuses to run without it.
    await pool.query('CREATE TABLE brand_new_table (id int)');
    assert.deepEqual(await unlistedTables(pool), ['brand_new_table']);
    await withApi(pool, async (call) => {
      const refused = await call('/api/backup');
      assert.equal(refused.status, 500);
      assert.match(String(refused.data['error']), /brand_new_table/);
    });
  });

  await t.test('a backup restores into an empty database with the same rows', async () => {
    await seed();
    const before = await counts();
    for (const table of [
      'securities',
      'mock_accounts',
      'mock_orders',
      'mock_positions',
      'daily_picks',
    ] as const) {
      assert.equal(before[table], 1, table);
    }
    assert.equal(before['mock_snapshots'], 1);
    let file: Record<string, unknown> = {};
    await withApi(pool, async (call) => {
      const response = await call('/api/backup');
      assert.equal(response.status, 200);
      file = response.data;
    });
    assert.equal(file['app'], 'mock-trading');
    const exported = file['tables'] as Record<string, unknown[]>;
    for (const table of BACKUP_TABLES) assert.equal(exported[table]!.length, before[table], table);

    await resetDatabase(pool);
    await withApi(pool, async (call) => {
      const restored = await call('/api/backup/restore', { method: 'POST', body: file });
      assert.equal(restored.status, 200);
      assert.deepEqual(restored.data['restored'], before);
    });
    assert.deepEqual(await counts(), before);
    // The restored data is the same data, row for row.
    await withApi(pool, async (call) => {
      const again = await call('/api/backup');
      assert.deepEqual(again.data['tables'] as unknown, exported);
    });
    // New rows continue after the restored ids.
    const next = await pool.query<{ id: string }>(
      'INSERT INTO mock_accounts (initial_cash_krw, cash_krw, closed_at) VALUES (10000000, 10000000, now()) RETURNING id',
    );
    assert.ok(
      Number(next.rows[0]!.id) >
        Math.max(...(exported['mock_accounts'] as { id: number }[]).map((r) => r.id)),
    );
  });

  await t.test('a restored pick shows the news it cited and no other (#141)', async () => {
    const cited = [{ title: 'Cited', link: 'https://n.test/Cited', publisher: 'n.test' }];
    await seed();
    let file: Record<string, unknown> = {};
    await withApi(pool, async (call) => {
      assert.deepEqual(await pickNews(call), cited, 'a pick stored without its headlines');
      file = (await call('/api/backup')).data;
    });
    const tables = file['tables'] as Record<string, Record<string, unknown>[]>;
    // A file made before #141 has the ids only.
    const older = {
      ...file,
      tables: {
        ...tables,
        daily_picks: tables['daily_picks']!.map((row) =>
          Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'news')),
        ),
      },
    };
    for (const [body, expected] of [
      [file, cited],
      [older, []],
    ] as const) {
      await resetDatabase(pool);
      // The news job of this database ran first: its first row has the id the pick cites.
      await addNews('Unrelated');
      await withApi(pool, async (call) => {
        const restored = await call('/api/backup/restore', { method: 'POST', body });
        assert.equal(restored.status, 200);
        assert.deepEqual(await pickNews(call), expected);
      });
    }
  });

  await t.test(
    'a restore works after the first-run settings are saved and with an older file (#115)',
    async () => {
      await seed();
      let file: Record<string, unknown> = {};
      await withApi(pool, async (call) => {
        file = (await call('/api/backup')).data;
      });
      const tables = file['tables'] as Record<string, unknown[]>;
      // A file made before user_settings existed has no list for it.
      const older = { ...file, tables: { ...tables } };
      delete (older.tables as Record<string, unknown>)['user_settings'];

      await resetDatabase(pool);
      await withApi(pool, async (call) => {
        // The first-run guide saved settings; no trading data exists, so the restore is still allowed.
        await pool.query(
          `INSERT INTO user_settings (user_id, time_zone, weight_unit, currency)
         VALUES ('local', 'Asia/Seoul', 'kg', 'KRW')`,
        );
        const restored = await call('/api/backup/restore', { method: 'POST', body: older });
        assert.equal(restored.status, 200);
        assert.equal((restored.data['restored'] as Record<string, number>)['user_settings'], 0);
        assert.equal((await counts())['mock_accounts'], 1);
        assert.equal((await counts())['user_settings'], 1, 'the saved settings stay');
      });

      // A file with settings replaces the saved row instead of colliding with it.
      await resetDatabase(pool);
      await pool.query(
        `INSERT INTO user_settings (user_id, time_zone, weight_unit, currency)
       VALUES ('local', 'Asia/Seoul', 'kg', 'KRW')`,
      );
      const withSettings = {
        ...file,
        tables: {
          ...tables,
          user_settings: [
            {
              user_id: 'local',
              time_zone: 'America/New_York',
              weight_unit: 'lb',
              currency: 'USD',
              updated_at: '2026-11-09T00:00:00Z',
            },
          ],
        },
      };
      await withApi(pool, async (call) => {
        const restored = await call('/api/backup/restore', { method: 'POST', body: withSettings });
        assert.equal(restored.status, 200);
      });
      const row = await pool.query<{ currency: string; time_zone: string }>(
        'SELECT currency, time_zone FROM user_settings',
      );
      assert.deepEqual(row.rows, [{ currency: 'USD', time_zone: 'America/New_York' }]);
    },
  );

  await t.test(
    'a restore works when the price job already stored securities under other ids (#139)',
    async () => {
      await seed();
      // The catalogue of the source install: more securities, of which the rows use one.
      await pool.query(
        `INSERT INTO securities (market, symbol, name, kind, currency)
         SELECT 'KOSDAQ', lpad(n::text, 6, '9'), 'Other ' || n, 'stock', 'KRW' FROM generate_series(1, 50) AS n`,
      );
      let file: Record<string, unknown> = {};
      await withApi(pool, async (call) => {
        file = (await call('/api/backup')).data;
      });
      const tables = file['tables'] as Record<string, Record<string, unknown>[]>;
      assert.deepEqual(
        tables['securities']!.map((row) => row['symbol']),
        ['005930'],
      );
      const symbols = async () => {
        const { rows } = await pool.query<{ place: string; symbol: string }>(
          `SELECT u.place, s.symbol FROM (
             SELECT 'holding' AS place, security_id FROM mock_holdings
             UNION ALL SELECT 'order', security_id FROM mock_orders
             UNION ALL SELECT 'position', security_id FROM mock_positions
             UNION ALL SELECT 'pick', security_id FROM daily_picks
           ) u JOIN securities s ON s.id = u.security_id ORDER BY 1`,
        );
        return rows;
      };
      const before = await symbols();
      assert.equal(before.length, 4);

      // A file made before #139 carries the whole catalogue, here with a security this install does not have.
      const full = {
        ...file,
        tables: {
          ...tables,
          securities: [
            ...tables['securities']!,
            { ...tables['securities']![0], id: 777, symbol: '000660', name: 'SK hynix' },
          ],
        },
      };
      for (const body of [file, full]) {
        await resetDatabase(pool);
        // The price job ran first: another security has the id the file uses for Samsung.
        await pool.query(
          `INSERT INTO securities (market, symbol, name, kind, currency)
           VALUES ('KOSPI', '000020', 'Dongwha', 'stock', 'KRW'), ('KOSPI', '005930', 'Samsung Electronics', 'stock', 'KRW')`,
        );
        await withApi(pool, async (call) => {
          const restored = await call('/api/backup/restore', { method: 'POST', body });
          assert.equal(restored.status, 200);
          assert.equal((restored.data['restored'] as Record<string, number>)['securities'], 1);
        });
        assert.deepEqual(await symbols(), before);
        assert.equal((await counts())['securities'], 2, 'no security is added or doubled');
      }

      // A security the price job has not stored is added under a free id.
      await resetDatabase(pool);
      await pool.query(
        `INSERT INTO securities (market, symbol, name, kind, currency)
         VALUES ('KOSPI', '000020', 'Dongwha', 'stock', 'KRW')`,
      );
      await withApi(pool, async (call) => {
        const restored = await call('/api/backup/restore', { method: 'POST', body: file });
        assert.equal(restored.status, 200);
        assert.deepEqual(await symbols(), before);
        assert.equal((await counts())['securities'], 2);
      });

      // Rows of a security the file does not have are refused, and nothing is stored.
      await resetDatabase(pool);
      await withApi(pool, async (call) => {
        const refused = await call('/api/backup/restore', {
          method: 'POST',
          body: { ...file, tables: { ...tables, securities: [] } },
        });
        assert.equal(refused.status, 400);
        assert.match(String(refused.data['error']), /security that is not in it/);
      });
      assert.equal((await counts())['mock_accounts'], 0);
    },
  );

  await t.test(
    'a restore is refused when data exists, the file is newer or not a backup',
    async () => {
      await seed();
      let file: Record<string, unknown> = {};
      await withApi(pool, async (call) => {
        file = (await call('/api/backup')).data;
        const occupied = await call('/api/backup/restore', { method: 'POST', body: file });
        assert.equal(occupied.status, 409);
        assert.match(String(occupied.data['error']), /empty database/);
      });
      await resetDatabase(pool);
      await withApi(pool, async (call) => {
        const newer = await call('/api/backup/restore', {
          method: 'POST',
          body: { ...file, migration: '999_future.sql' },
        });
        assert.equal(newer.status, 409);
        assert.match(String(newer.data['error']), /newer version/);
        const wrongApp = await call('/api/backup/restore', {
          method: 'POST',
          body: { ...file, app: 'something-else' },
        });
        assert.equal(wrongApp.status, 400);
        const broken = await call('/api/backup/restore', { method: 'POST', body: { hello: 1 } });
        assert.equal(broken.status, 400);
        // A row the tables refuse is a 400 and nothing is stored.
        const tables = file['tables'] as Record<string, Record<string, unknown>[]>;
        const bad = {
          ...file,
          tables: { ...tables, mock_accounts: [{ ...tables['mock_accounts']![0], cash_krw: -5 }] },
        };
        const refused = await call('/api/backup/restore', { method: 'POST', body: bad });
        assert.equal(refused.status, 400);
      });
      assert.equal((await counts())['mock_accounts'], 0);
    },
  );
});
