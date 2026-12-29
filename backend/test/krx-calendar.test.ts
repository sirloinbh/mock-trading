import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type CalendarDay, KisError, parseCalendar } from '../src/prices/kis.js';
import { readCalendar, ruleClosures } from '../src/prices/krx-calendar.js';

// #321 Parsing and the computed KRX-only closures; no database.

// The shape of a KIS 국내휴장일조회 answer (CTCA0903R): one row per calendar day with opnd_yn (market open). The
// field names come from the KIS API portal's description; a real page was read with the live key on 2026-12-26 (#5).
const recorded = {
  rt_cd: '0',
  msg_cd: 'KIOK0460',
  output: [
    {
      bass_dt: '20261224',
      wday_dvsn_cd: '05',
      bzdy_yn: 'Y',
      tr_day_yn: 'Y',
      opnd_yn: 'Y',
      sttl_day_yn: 'Y',
    },
    {
      bass_dt: '20261225',
      wday_dvsn_cd: '06',
      bzdy_yn: 'N',
      tr_day_yn: 'N',
      opnd_yn: 'N',
      sttl_day_yn: 'N',
    },
    {
      bass_dt: '20261226',
      wday_dvsn_cd: '07',
      bzdy_yn: 'N',
      tr_day_yn: 'N',
      opnd_yn: 'N',
      sttl_day_yn: 'N',
    },
  ],
};

test('parses the days of a recorded answer', () => {
  assert.deepEqual(parseCalendar(recorded), [
    { date: '2026-12-24', open: true },
    { date: '2026-12-25', open: false },
    { date: '2026-12-26', open: false },
  ]);
});

test('skips rows it cannot read and refuses an answer without rows', () => {
  assert.deepEqual(
    parseCalendar({
      output: [
        { bass_dt: 'x', opnd_yn: 'Y' },
        { bass_dt: '20261224', opnd_yn: '?' },
        null,
        { bass_dt: '20261224', opnd_yn: 'Y' },
      ],
    }),
    [{ date: '2026-12-24', open: true }],
  );
  assert.throws(() => parseCalendar({ rt_cd: '0' }), /not in the expected format/);
  assert.throws(() => parseCalendar(null), /not in the expected format/);
});

test('Labour Day and the last weekday of the year are KRX-only closures', () => {
  // 2026: May 1 is a Friday; Dec 31 is a Thursday.
  assert.deepEqual(ruleClosures(2026), [
    { date: '2026-05-01', name: 'Labour Day' },
    { date: '2026-12-31', name: 'Year-end market closure' },
  ]);
  // 2027: May 1 is a Saturday (no weekday closure); Dec 31 is a Friday.
  assert.deepEqual(ruleClosures(2027), [{ date: '2027-12-31', name: 'Year-end market closure' }]);
  // 2028: Dec 31 is a Sunday, so the closing day is Friday Dec 29.
  assert.equal(ruleClosures(2028).at(-1)?.date, '2028-12-29');
});

// #132 KIS refuses calls that come too fast.
const twoDays = (from: string): CalendarDay[] => [
  { date: from, open: true },
  { date: from.replace(/\d\d$/, (day) => String(Number(day) + 1).padStart(2, '0')), open: false },
];
const limited = () => new KisError('rate_limit', 'KIS says too many requests');

test('the calendar pages are read with a pause between them', async () => {
  const steps: (string | number)[] = [];
  const days = await readCalendar(
    (from) => {
      steps.push(from);
      return Promise.resolve(twoDays(from));
    },
    '2026-12-01',
    '2026-12-05',
    (ms) => {
      steps.push(ms);
      return Promise.resolve();
    },
  );
  assert.deepEqual(steps, ['2026-12-01', 1100, '2026-12-03', 1100, '2026-12-05']);
  assert.equal(days.size, 5, 'nothing after the horizon');
});

test('a page refused for its rate is asked again, and the read finishes', async () => {
  const calls: string[] = [];
  const pauses: number[] = [];
  const days = await readCalendar(
    (from) => {
      calls.push(from);
      return calls.length === 2 ? Promise.reject(limited()) : Promise.resolve(twoDays(from));
    },
    '2026-12-01',
    '2026-12-04',
    (ms) => {
      pauses.push(ms);
      return Promise.resolve();
    },
  );
  assert.deepEqual(calls, ['2026-12-01', '2026-12-03', '2026-12-03']);
  assert.deepEqual(pauses, [1100, 5000]);
  assert.equal(days.size, 4);
});

test('a rate limit that stays, and any other error, end the read', async () => {
  let calls = 0;
  const failing = (error: Error) => () => {
    calls += 1;
    return Promise.reject(error);
  };
  const noWait = () => Promise.resolve();
  await assert.rejects(
    readCalendar(failing(limited()), '2026-12-01', '2026-12-04', noWait),
    /too many requests/,
  );
  assert.equal(calls, 4);
  calls = 0;
  const down = new KisError('unavailable', 'KIS request failed');
  await assert.rejects(readCalendar(failing(down), '2026-12-01', '2026-12-04', noWait), /failed/);
  assert.equal(calls, 1);
});
