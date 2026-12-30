// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/test/
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { levelDates } from '@sirloinbh/goal-levels';
import express from 'express';
import { Pool } from 'pg';

import { withTransaction } from '../src/standard/db.js';
import { errorHandler } from '../src/standard/http.js';
import {
  buildLadder,
  currentLevelOf,
  exportLevel,
  firstPlan,
  levelBackup,
  type LevelMetric,
  levelOperations,
  levelSetupInput,
  readLevelView,
  registerLevelRoutes,
  restoreLevel,
  subGoalStatus,
} from '../src/standard/level.js';
import { type ApiCall, withApi } from './standard/api.js';
import { expectResponse } from './standard/response.js';

// The Level menu module (project-standards #1268, ADR-0032). Every number here is made up.

// Every answer below must match what levelOperations documents for its route (#1926).
const documented =
  (call: ApiCall): ApiCall =>
  async (path, init) => {
    const answer = await call(path, init);
    expectResponse(levelOperations, `${init?.method ?? 'GET'} ${path.replace(/\/\d+$/, '/:id')}`, answer);
    return answer;
  };

// #1287: the DB tests never connect to the TEST_DATABASE_URL database itself. Some apps clone it as a template for each
// test file (CREATE DATABASE ... TEMPLATE), and PostgreSQL refuses that while another session is connected to it. Each
// test makes an empty database of its own through the maintenance database instead, with only the Level tables, and
// drops it at the end. The returned function opens a pool on a new schema in that database.
async function ownDatabase(t: TestContext) {
  const source = new URL(process.env['TEST_DATABASE_URL'] ?? '');
  const name = `level_test_${process.pid}_${randomBytes(4).toString('hex')}`;
  const adminUrl = new URL(source);
  adminUrl.pathname = '/postgres';
  const admin = new Pool({ connectionString: adminUrl.toString(), max: 1 });
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(source);
  url.pathname = `/${name}`;
  const pools: Pool[] = [];
  t.after(async () => {
    for (const pool of pools) await pool.end();
    // pool.end() returns before the server has closed the sessions, and WITH (FORCE) would kill one that is still
    // closing, which reaches the test as an error. Wait for them instead: 55006 means a session is still connected.
    for (let tries = 0; ; tries++) {
      try {
        await admin.query(`DROP DATABASE IF EXISTS ${name}`);
        break;
      } catch (error) {
        if ((error as { code?: string }).code !== '55006' || tries >= 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    await admin.end();
  });
  const tables = readFileSync(join(import.meta.dirname, '../src/standard/level-tables.sql'), 'utf8');
  return async (schema: string) => {
    const pool = new Pool({ connectionString: url.toString(), options: `-c search_path=${schema}` });
    // An idle connection that the server ends (for example another test file stopping sessions) must not crash the
    // test process; a query on a broken connection still fails the test.
    pool.on('error', () => undefined);
    pools.push(pool);
    await pool.query(`CREATE SCHEMA ${schema}`);
    await pool.query(tables);
    return pool;
  };
}
const dates = levelDates({ lv0Start: '2026-11-29', lv1Start: '2027-01-01' });
const lift: LevelMetric = {
  id: 1,
  key: 'lift',
  label: 'Lift total',
  kind: 'curve',
  direction: 'up',
  unit: 'kg',
  roundingUnit: 5,
  curve: 'linear',
  baseline: 100,
  final: 210,
  table: null,
  bandMin: null,
  bandMax: null,
  items: [],
};
const weight: LevelMetric = {
  ...lift,
  id: 2,
  key: 'weight',
  label: 'Weight',
  kind: 'hold',
  curve: null,
  baseline: null,
  final: null,
  bandMin: 60,
  bandMax: 62,
};
const books: LevelMetric = {
  ...lift,
  id: 3,
  key: 'books',
  label: 'Books',
  kind: 'milestone',
  curve: null,
  items: [
    { key: 'a', title: 'Book A', level: 1 },
    { key: 'b', title: 'Book B', level: 1 },
    { key: 'c', title: 'Book C', level: 2 },
  ],
};
const result = (
  id: number,
  metricId: number,
  level: number,
  value: number,
  measuredOn: string,
  itemKey: string | null = null,
) => ({ id, metricId, level, value, measuredOn, itemKey });

test('the current level is 0 before Lv1, the level whose dates hold today, and 11 after the end', () => {
  assert.equal(currentLevelOf(dates, '2026-12-15'), 0);
  assert.equal(currentLevelOf(dates, '2027-01-01'), 1);
  assert.equal(currentLevelOf(dates, '2031-07-01'), 5);
  assert.equal(currentLevelOf(dates, '2040-01-01'), 11);
});

test('version 1 takes the curve targets, leaves hold targets empty and puts milestone items on their level', () => {
  const plan = firstPlan([lift, weight, books], dates);
  assert.deepEqual(
    plan.filter((p) => p.metricId === 1).map((p) => p.target),
    [100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210],
  );
  assert.ok(plan.filter((p) => p.metricId === 2).every((p) => p.target === null));
  assert.deepEqual(
    plan
      .filter((p) => p.metricId === 3 && p.items.length)
      .map((p) => [p.level, p.items.map((i) => i.key)]),
    [
      [1, ['a', 'b']],
      [2, ['c']],
    ],
  );
  assert.throws(
    () => firstPlan([{ ...lift, baseline: null }], dates),
    /baseline and final value of Lift total/,
  );
});

test('a level is rated by its lowest metric, only when every curve and hold metric has a result', () => {
  const metrics = [lift, weight, books];
  const plan = firstPlan(metrics, dates);
  const results = [
    result(1, 1, 1, 112, '2027-03-01'),
    result(2, 2, 1, 61, '2027-03-01'),
    result(3, 3, 1, 1, '2027-02-01', 'a'),
  ];
  const lv1 = buildLadder(metrics, plan, results, dates)[1];
  assert.equal(lv1?.metrics[0]?.rate, 1.2);
  assert.equal(lv1?.metrics[1]?.rate, 1);
  assert.equal(lv1?.metrics[2]?.rate, 0.5, 'one of the two Lv1 books is done');
  assert.equal(lv1?.rate, 0.5);
  assert.equal(lv1?.status, 'missed');

  const done = buildLadder(
    metrics,
    plan,
    [...results, result(4, 3, 1, 1, '2027-04-01', 'b')],
    dates,
  )[1];
  assert.equal(done?.rate, 1);
  assert.equal(done?.status, 'met');
  assert.equal(done?.late, false);

  const lv2 = buildLadder(metrics, plan, [result(5, 1, 2, 125, '2028-02-01')], dates)[2];
  assert.equal(lv2?.rate, null, 'the hold metric has no Lv2 result yet');
});

test('the latest result counts, a result on or after the end date is late, and down metrics rate the same way', () => {
  const pace: LevelMetric = {
    ...lift,
    id: 9,
    key: 'pace',
    direction: 'down',
    baseline: 400,
    final: 290,
    roundingUnit: 10,
  };
  const plan = firstPlan([pace], dates);
  const lv1Target = plan.find((p) => p.level === 1)?.target ?? 0;
  const rows = buildLadder(
    [pace],
    plan,
    [result(1, 9, 1, 395, '2027-05-01'), result(2, 9, 1, lv1Target, '2028-01-01')],
    dates,
  );
  assert.equal(rows[1]?.rate, 1);
  assert.equal(rows[1]?.late, true);
});

test('a level met on time stays on time after later items and later measurements (#1790)', () => {
  const metrics = [lift, weight, books];
  const plan = firstPlan(metrics, dates);
  const onTime = [
    result(1, 1, 1, 105, '2027-02-01'),
    result(2, 1, 1, 112, '2027-06-01'),
    result(3, 2, 1, 61, '2027-06-01'),
    result(4, 3, 1, 1, '2027-02-01', 'a'),
    result(5, 3, 1, 1, '2027-12-31', 'b'),
  ];
  const lv1 = (results: typeof onTime) => buildLadder(metrics, plan, results, dates)[1];
  assert.equal(lv1(onTime)?.late, false);
  // An Lv2 item, a second entry of an Lv1 item, and new curve and hold values, all after Lv1 ended.
  const later = lv1([
    ...onTime,
    result(6, 3, 2, 1, '2028-03-01', 'c'),
    result(7, 3, 2, 1, '2028-03-01', 'a'),
    result(8, 1, 1, 115, '2028-03-01'),
    result(9, 2, 1, 60, '2028-03-01'),
  ]);
  assert.equal(later?.rate, 1);
  assert.equal(later?.late, false);
  assert.equal(later?.metrics[2]?.measuredOn, '2027-12-31', 'the Lv2 item does not date Lv1');
  // The last Lv1 item done after the end date still makes the level late.
  assert.equal(lv1([...onTime.slice(0, 4), result(5, 3, 1, 1, '2028-01-01', 'b')])?.late, true);
});

test('a sub-goal with a target is rated from the previous level target of its metric', () => {
  const plan = firstPlan([lift], dates);
  const goal = {
    id: 1,
    level: 2,
    block: 1,
    title: 'Plan 1',
    startDate: '2028-01-01',
    deadline: '2028-03-24',
    metricId: 1,
    target: 115,
    actual: 114,
    done: false,
  };
  assert.equal(subGoalStatus(goal, [lift], plan), 'partial');
  assert.equal(subGoalStatus({ ...goal, actual: null }, [lift], plan), null);
});

test('the setup input names the field of each problem in English', () => {
  const parsed = levelSetupInput.safeParse({
    lv0Start: '2027-01-01',
    lv1Start: '2026-01-01',
    metrics: [
      { key: 'x', label: 'X', kind: 'curve' },
      { key: 'x', label: 'Y', kind: 'hold' },
    ],
  });
  assert.equal(parsed.success, false);
  const issues = parsed.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`) ?? [];
  assert.ok(issues.includes('metrics.0.curve: Choose a curve.'));
  assert.ok(
    issues.includes('metrics.1.bandMin: Enter a band whose lowest value is not above its highest.'),
  );
  assert.ok(issues.includes('lv1Start: Lv1 must start after Lv0.'));
  const february = levelSetupInput.safeParse({ lv1Start: '2027-02-01', metrics: [{ key: 'x', label: 'X', kind: 'curve', curve: 'linear', final: 2 }] });
  assert.deepEqual(
    february.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    ['lv1Start: Lv1 must start on January 1.'],
  );
  assert.ok(issues.includes('metrics.1.key: Metric keys must be different.'));
});

test('a migration that creates the Level tables is an unchanged copy of standard/level-tables.sql', () => {
  const source = readFileSync(
    join(import.meta.dirname, '../src/standard/level-tables.sql'),
    'utf8',
  ).replace(/\r\n/g, '\n');
  const dir = join(import.meta.dirname, '../../database/migrations');
  const copies = (existsSync(dir) ? readdirSync(dir) : [])
    .filter((name) => name.endsWith('.sql'))
    .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8').replace(/\r\n/g, '\n') }))
    .filter((m) => /CREATE TABLE IF NOT EXISTS goal_metrics\b/.test(m.sql));
  assert.ok(
    copies.length <= 1,
    `only one migration creates the Level tables: ${copies.map((c) => c.name).join(', ')}`,
  );
  for (const copy of copies)
    assert.equal(
      copy.sql,
      source,
      `${copy.name} differs from backend/src/standard/level-tables.sql`,
    );
});

test(
  'the Level routes keep a plan, its results, changes, re-plans, sub-goals and links',
  { skip: !process.env['TEST_DATABASE_URL'] },
  async (t) => {
    const pool = await (await ownDatabase(t))('level_routes');
    const app = express();
    app.use(express.json());
    registerLevelRoutes(app, pool);
    app.use(errorHandler);

    await withApi(app, async (plainCall) => {
      const call = documented(plainCall);
      const empty = await call('/api/level');
      assert.equal(empty.status, 200);
      assert.equal(empty.data['fixed'], false);

      const setup = {
        lv0Start: '2020-01-01',
        lv1Start: '2021-01-01',
        metrics: [
          {
            key: 'lift',
            label: 'Lift total',
            kind: 'curve',
            unit: 'kg',
            roundingUnit: 5,
            curve: 'linear',
            final: 210,
          },
          {
            key: 'books',
            label: 'Books',
            kind: 'milestone',
            items: [{ key: 'a', title: 'Book A', level: 1 }],
          },
        ],
      };
      // A start that is not January 1 is refused and nothing is stored, so the page still loads (#1788).
      const refused = await call('/api/level/setup', { method: 'PUT', body: { ...setup, lv0Start: '2027-01-01', lv1Start: '2027-02-01' } });
      assert.equal(refused.status, 400);
      const after = await call('/api/level');
      assert.equal(after.status, 200);
      assert.deepEqual([after.data['metrics'], after.data['lv1Start']], [[], '2027-01-01']);

      // PostgreSQL refuses a NUL escape in the jsonb column of the items (22P05): bad input, not a server error (#1824).
      const errors = t.mock.method(console, 'error', () => undefined);
      const books = { key: 'books', label: 'Books', kind: 'milestone', items: [{ key: 'a', title: 'Book\u0000A', level: 1 }] };
      const nul = await call('/api/level/setup', { method: 'PUT', body: { ...setup, metrics: [books] } });
      assert.deepEqual([nul.status, nul.data['error']], [400, 'Input contains a character that is not allowed (NUL)']);
      assert.equal(errors.mock.callCount(), 0);
      errors.mock.restore();

      assert.equal((await call('/api/level/setup', { method: 'PUT', body: setup })).status, 200);
      const draft = (await call('/api/level')).data as { metrics: { id: number; key: string }[] };
      const liftId = draft.metrics.find((m) => m.key === 'lift')?.id ?? 0;
      const booksId = draft.metrics.find((m) => m.key === 'books')?.id ?? 0;

      assert.equal(
        (await call('/api/level/plan', { method: 'POST' })).status,
        400,
        'no baseline and no Lv0 result yet',
      );
      assert.equal(
        (
          await call('/api/level/results', {
            method: 'POST',
            body: { metricId: liftId, level: 0, value: 100, measuredOn: '2020-06-01' },
          })
        ).status,
        201,
      );
      const fixed = await call('/api/level/plan', { method: 'POST' });
      assert.equal(fixed.status, 200);
      assert.equal(fixed.data['version'], 1);
      assert.equal((await call('/api/level/plan', { method: 'POST' })).status, 409);
      assert.equal((await call('/api/level/setup', { method: 'PUT', body: setup })).status, 409);

      assert.equal(
        (
          await call('/api/level/results', {
            method: 'POST',
            body: {
              metricId: booksId,
              level: 1,
              value: 1,
              measuredOn: '2021-02-01',
              itemKey: 'zzz',
            },
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await call('/api/level/results', {
            method: 'POST',
            body: { metricId: booksId, level: 1, value: 1, measuredOn: '2021-02-01', itemKey: 'a' },
          })
        ).status,
        201,
      );
      assert.equal(
        (
          await call('/api/level/results', {
            method: 'POST',
            body: { metricId: liftId, level: 1, value: 130, measuredOn: '2021-06-01' },
          })
        ).status,
        201,
      );
      assert.equal(
        (
          await call('/api/level/results', {
            method: 'POST',
            body: { metricId: liftId, level: 1, value: 130, measuredOn: '2999-01-01' },
          })
        ).status,
        400,
      );

      const changed = await call('/api/level/targets', {
        method: 'POST',
        body: { metricId: liftId, level: 2, target: 125, reason: 'Made-up change' },
      });
      assert.equal(changed.status, 200);
      assert.equal(changed.data['version'], 2);
      const replanned = await call('/api/level/replan', {
        method: 'POST',
        body: { metricId: liftId, reason: 'Ahead of plan' },
      });
      assert.equal(replanned.status, 200);
      const view = replanned.data as {
        version: number;
        plan: { metricId: number; level: number; target: number }[];
        revisions: { field: string; from: string; to: string }[];
        ladder: { level: number; status: string | null }[];
      };
      assert.equal(view.version, 3);
      assert.equal(
        view.plan.find((p) => p.metricId === liftId && p.level === 11)?.target,
        210,
        'the final value stays',
      );
      assert.equal(
        view.plan.find((p) => p.metricId === liftId && p.level === 1)?.target,
        110,
        'levels up to the latest result stay',
      );
      assert.deepEqual(
        view.revisions.map((r) => r.field),
        ['Re-plan from Lv1', 'Target'],
      );
      assert.equal(view.revisions[1]?.from, '120 kg');
      assert.equal(
        view.ladder[1]?.status,
        'met',
        'the lift is over its target, but the level takes the lowest rate',
      );

      const goal = await call('/api/level/sub-goals', {
        method: 'POST',
        body: {
          level: 1,
          block: 1,
          title: 'Plan 1',
          startDate: '2021-01-01',
          deadline: '2021-03-25',
        },
      });
      assert.equal(goal.status, 201);
      assert.equal(
        (
          await call(`/api/level/sub-goals/${goal.data['id']}`, {
            method: 'PUT',
            body: {
              level: 1,
              block: 1,
              title: 'Plan 1',
              startDate: '2021-01-01',
              deadline: '2021-03-25',
              done: true,
            },
          })
        ).status,
        200,
      );
      const link = {
        level: 1,
        targetProject: 'other-app',
        targetLevel: 1,
        kind: 'related',
        label: 'Other goal',
      };
      assert.equal((await call('/api/level/links', { method: 'POST', body: link })).status, 201);
      assert.equal((await call('/api/level/links', { method: 'POST', body: link })).status, 409);
      const final = (await call('/api/level')).data as {
        subGoals: { done: boolean }[];
        links: unknown[];
      };
      assert.equal(final.subGoals[0]?.done, true);
      assert.equal(final.links.length, 1);
      assert.equal((await call('/api/level/sub-goals/999999', { method: 'DELETE' })).status, 404);
    });
  },
);

test(
  'a renamed metric keeps its results, and removing one with results needs a confirmation (#1786)',
  { skip: !process.env['TEST_DATABASE_URL'] },
  async (t) => {
    const pool = await (await ownDatabase(t))('level_rename');
    const app = express();
    app.use(express.json());
    registerLevelRoutes(app, pool);
    app.use(errorHandler);

    await withApi(app, async (plainCall) => {
      const call = documented(plainCall);
      type View = { metrics: { id: number; key: string }[]; results: { metricId: number; value: number }[] };
      const metric = (key: string, id?: number) => ({ ...(id ? { id } : {}), key, label: `Metric ${key}`, kind: 'curve', curve: 'linear', final: 210 });
      const save = (metrics: object[], confirmRemoved?: number[]) =>
        call('/api/level/setup', { method: 'PUT', body: { lv0Start: '2020-01-01', lv1Start: '2021-01-01', metrics, ...(confirmRemoved ? { confirmRemoved } : {}) } });
      const ids = (data: unknown) => (data as View).metrics.map((m) => [m.key, m.id]);

      const first = await save([metric('lift'), metric('run')]);
      const [lift = 0, run = 0] = (first.data as View).metrics.map((m) => m.id);
      for (const [metricId, value] of [
        [lift, 100],
        [lift, 105],
        [run, 5],
      ])
        assert.equal((await call('/api/level/results', { method: 'POST', body: { metricId, level: 0, value, measuredOn: '2020-06-01' } })).status, 201);

      const renamed = await save([metric('squat', lift), metric('run', run)]);
      assert.equal(renamed.status, 200);
      assert.deepEqual(ids(renamed.data), [['squat', lift], ['run', run]]);
      assert.equal((renamed.data as View).results.filter((r) => r.metricId === lift).length, 2);
      const swapped = await save([metric('run', lift), metric('squat', run)]);
      assert.deepEqual(ids(swapped.data), [['run', lift], ['squat', run]], 'two metrics can swap keys');

      // A form that knows no ids (an older tab) matches by key, and a key it changed is a removal.
      assert.deepEqual(ids((await save([metric('run'), metric('squat')])).data), [['run', lift], ['squat', run]]);
      const refused = await save([metric('other'), metric('squat')]);
      assert.equal(refused.status, 409);
      assert.equal(refused.data['error'], 'Saving would remove Metric run and its 2 recorded results. Confirm the removal first.');
      assert.equal((await save([metric('squat', run)], [run])).status, 409, 'only the named metric is confirmed');
      assert.equal(((await call('/api/level')).data as View).results.length, 3, 'a refused save changes nothing');

      const removed = await save([metric('squat', run)], [lift]);
      assert.deepEqual(ids(removed.data), [['squat', run]]);
      assert.equal((removed.data as View).results.length, 1);
      assert.equal((await save([metric('lift', lift)])).status, 409, 'an id that is gone is refused');
      assert.equal((await save([metric('a', run), metric('b', run)])).status, 400);
    });
  },
);

test('the backup section is checked before a restore', () => {
  const tables = {
    goal_settings: [],
    goal_metrics: [],
    level_plans: [],
    level_results: [],
    plan_revisions: [],
    sub_goals: [],
    goal_links: [],
  };
  assert.equal(levelBackup.safeParse({ version: 1, tables }).success, true);
  assert.equal(
    levelBackup.safeParse({ version: 2, tables }).error?.issues[0]?.message,
    'This Level backup version is not supported.',
  );
  assert.equal(levelBackup.safeParse({ version: 1, tables: { ...tables, goal_links: 'x' } }).success, false);
  assert.equal(
    levelBackup.safeParse({ version: 1, tables: { ...tables, goal_settings: [{}, {}] } }).error?.issues[0]
      ?.message,
    'The Level settings hold one row.',
  );
});

test(
  'a Level backup restores the same Level view into an empty database, and merge never mixes two plans',
  { skip: !process.env['TEST_DATABASE_URL'] },
  async (t) => {
    const schemaPool = await ownDatabase(t);
    const from = await schemaPool('level_from');
    const to = await schemaPool('level_to');
    const today = '2021-06-01';

    const app = express();
    app.use(express.json());
    registerLevelRoutes(app, from);
    app.use(errorHandler);
    await withApi(app, async (plainCall) => {
      const call = documented(plainCall);
      const setup = {
        lv0Start: '2020-01-01',
        lv1Start: '2021-01-01',
        metrics: [
          { key: 'lift', label: 'Lift total', kind: 'curve', unit: 'kg', roundingUnit: 5, curve: 'linear', baseline: 100, final: 210 },
          { key: 'pace', label: 'Pace', kind: 'curve', unit: 'min/km', curve: 'log', direction: 'down', baseline: 6.5, final: 4.25 },
        ],
      };
      assert.equal((await call('/api/level/setup', { method: 'PUT', body: setup })).status, 200);
      assert.equal((await call('/api/level/plan', { method: 'POST' })).status, 200);
      const view = (await call('/api/level')).data as { metrics: { id: number; key: string }[] };
      const lift = view.metrics.find((m) => m.key === 'lift')?.id;
      for (const body of [
        { metricId: lift, level: 1, value: 112.5, measuredOn: '2021-02-01' },
        { metricId: lift, level: 1, value: 115, measuredOn: '2021-03-01' },
      ])
        assert.equal((await call('/api/level/results', { method: 'POST', body })).status, 201);
      const target = { metricId: lift, level: 2, target: 125, reason: 'A made-up change' };
      assert.equal((await call('/api/level/targets', { method: 'POST', body: target })).status, 200);
      const subGoal = { level: 1, block: 1, title: 'Plan 1', startDate: '2021-01-01', deadline: '2021-03-25', metricId: lift, target: 110 };
      assert.equal((await call('/api/level/sub-goals', { method: 'POST', body: subGoal })).status, 201);
      const link = { level: 1, targetProject: 'other-app', targetLevel: 2, kind: 'prerequisite', label: 'Other goal' };
      assert.equal((await call('/api/level/links', { method: 'POST', body: link })).status, 201);
    });

    // Through JSON, as the backup file stores it.
    const file = levelBackup.parse(JSON.parse(JSON.stringify(await exportLevel(from))));
    assert.equal(file.tables.level_results.length, 2);
    assert.equal(file.tables.plan_revisions.length, 1);

    const summary = await withTransaction(to, (c) => restoreLevel(c, file, 'merge'));
    assert.equal(summary.restored, true);
    assert.equal(summary.added.level_plans, file.tables.level_plans.length);
    assert.deepEqual(await readLevelView(to, today), await readLevelView(from, today));

    // The id counters moved past the restored ids, so a new row does not collide.
    const metricId = file.tables.goal_metrics[0]?.['id'];
    await to.query("INSERT INTO level_results (metric_id, level, value, measured_on) VALUES ($1, 1, 120, '2021-04-01')", [metricId]);

    // Merge into a database that has a plan skips the section; replace swaps it.
    const before = await readLevelView(to, today);
    assert.equal((await withTransaction(to, (c) => restoreLevel(c, file, 'merge'))).restored, false);
    assert.deepEqual(await readLevelView(to, today), before);
    const replaced = await withTransaction(to, (c) => restoreLevel(c, file, 'replace'));
    assert.equal(replaced.restored, true);
    assert.ok(replaced.deleted > 0);
    assert.deepEqual(await readLevelView(to, today), await readLevelView(from, today));

    // An empty section clears the Level data on replace.
    const empty = levelBackup.parse(await exportLevel(await schemaPool('level_empty')));
    await withTransaction(to, (c) => restoreLevel(c, empty, 'replace'));
    assert.equal((await readLevelView(to, today)).metrics.length, 0);
  },
);
