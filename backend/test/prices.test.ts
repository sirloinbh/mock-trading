import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';

import type { Pool } from 'pg';

import {
  addDays,
  datesToFetch,
  fetchFailureLevel,
  latestUsDate,
  seoulHour,
} from '../src/prices/dates.js';
import { sourcesFromEnv } from '../src/prices/index.js';
import { koreaEximSource, parseEximUsd } from '../src/prices/koreaexim.js';
import { parseKrxDaily } from '../src/prices/krx.js';
import { SourceError } from '../src/prices/sources.js';
import { parseSupportedTickers, parseTiingoCloses, tiingoSource } from '../src/prices/tiingo.js';
import { firstZipEntry } from '../src/prices/zip.js';
import { withApi } from './helpers.js';

test('dates to fetch start the day after the checked date and stay within the last 10 days', () => {
  assert.deepEqual(datesToFetch('2026-11-05', '2026-11-08'), [
    '2026-11-06',
    '2026-11-07',
    '2026-11-08',
  ]);
  assert.deepEqual(datesToFetch('2026-11-08', '2026-11-08'), []);
  // First run, or a server that was off for weeks: only the last 10 days.
  const first = datesToFetch(null, '2026-11-08');
  assert.equal(first.length, 10);
  assert.equal(first[0], '2026-10-30');
  assert.deepEqual(datesToFetch('2026-09-01', '2026-11-08'), first);
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('a failed daily fetch is an error only from the last hourly try on (#159)', () => {
  // 12:00, 17:59, 18:00 and 20:00 in Seoul.
  const levels = ['03:00', '08:59', '09:00', '11:00'].map((time) =>
    fetchFailureLevel(new Date(`2026-11-10T${time}:00Z`)),
  );
  assert.deepEqual(levels, ['warn', 'warn', 'error', 'error']);
});

test('the latest US date is the New York date after 18:00 there, whatever daylight saving does', () => {
  // 12:00 in Seoul is 23:00 (EDT) or 22:00 (EST) of the day before in New York.
  assert.equal(latestUsDate(new Date('2026-07-10T03:00:00Z')), '2026-07-09');
  assert.equal(latestUsDate(new Date('2026-11-10T03:00:00Z')), '2026-11-09');
  // 23:30 in Seoul is 09:30 in New York: that day's market is not closed yet.
  assert.equal(latestUsDate(new Date('2026-11-10T14:30:00Z')), '2026-11-09');
  assert.equal(seoulHour(new Date('2026-11-10T03:00:00Z')), 12);
  assert.equal(seoulHour(new Date('2026-11-10T15:00:00Z')), 0);
});

/** A KRX item as the real answer has it (#102): every value a string. */
const krxItem = (
  code: string,
  name: string,
  close: string,
  { open = '100', volume = '1,000' }: { open?: string; volume?: string } = {},
) => ({
  BAS_DD: '20261106',
  ISU_CD: code,
  ISU_NM: name,
  TDD_CLSPRC: close,
  TDD_OPNPRC: open,
  ACC_TRDVOL: volume,
});

test('KRX rows keep the code, name and whole-won close and drop rows without a trade', () => {
  const rows = parseKrxDaily({
    OutBlock_1: [
      krxItem('005930', '삼성전자', '71,000'),
      krxItem('0001a0', ' 새종목 ', '5000'),
      krxItem('000020', '거래없음', '-'),
      krxItem('000030', '영원', '0'),
      krxItem('KR7000660001', '긴코드', '100'),
      krxItem('BAD', '코드오류', '100'),
    ],
  });
  assert.deepEqual(rows, [
    { symbol: '005930', name: '삼성전자', close: '71000' },
    { symbol: '0001A0', name: '새종목', close: '5000' },
  ]);
  assert.deepEqual(parseKrxDaily({ OutBlock_1: [] }), []);
  assert.throws(() => parseKrxDaily({ error: 'x' }), SourceError);
});

test('a halted KRX row (open 0 and volume 0 at the last close) is a missing day (#102)', () => {
  const rows = parseKrxDaily({
    OutBlock_1: [
      // As KRX answered for DH오토넥스 on 2026-11-13 and 2026-11-19.
      krxItem('000300', 'DH오토넥스', '4200', { open: '0', volume: '0' }),
      // Traded: an open of 0 alone or a volume of 0 alone is not the rule.
      krxItem('005930', '삼성전자', '71,000'),
      krxItem('000660', 'SK하이닉스', '180,000', { open: '0', volume: '12' }),
      krxItem('069500', 'KODEX 200', '35,000', { open: '35,100', volume: '0' }),
    ],
  });
  assert.deepEqual(
    rows.map((row) => row.symbol),
    ['005930', '000660', '069500'],
  );
});

test('a KRX weekend answer with rows of empty values reads as a day with no closes', () => {
  // The ETF endpoint answered 1,183 rows with BAS_DD=20261031 for Saturday 2026-10-31, every price and volume empty.
  const empty = { ...krxItem('069500', 'KODEX 200', ''), BAS_DD: '20261031' };
  assert.deepEqual(
    parseKrxDaily({ OutBlock_1: [{ ...empty, TDD_OPNPRC: '', ACC_TRDVOL: '' }] }),
    [],
  );
});

test('a KRX answer whose items lack the expected fields fails instead of reading as a holiday (#193)', () => {
  const missing = /KRX quote response is missing the code, name, close, open or volume fields/;
  // Renamed fields, as a changed response format would bring.
  assert.throws(
    () => parseKrxDaily({ OutBlock_1: [{ CODE: '005930', NAME: '삼성전자', CLOSE: '71000' }] }),
    missing,
  );
  // One item without a close field among good ones, and one without the volume a halt is read from.
  const { TDD_CLSPRC: _close, ...noClose } = krxItem('000660', 'SK하이닉스', '180,000');
  const { ACC_TRDVOL: _volume, ...noVolume } = krxItem('000300', 'DH오토넥스', '4200');
  assert.throws(
    () => parseKrxDaily({ OutBlock_1: [krxItem('005930', '삼성전자', '71,000'), noClose] }),
    missing,
  );
  assert.throws(() => parseKrxDaily({ OutBlock_1: [noVolume] }), missing);
  assert.throws(() => parseKrxDaily({ OutBlock_1: ['005930'] }), SourceError);
});

test('the Tiingo list keeps NYSE, NASDAQ and NYSE ARCA stocks and ETFs that still trade', () => {
  const csv = [
    'ticker,exchange,assetType,priceCurrency,startDate,endDate',
    'AAPL,NASDAQ,Stock,USD,1980-12-12,2026-11-06',
    'BRK-B,NYSE,Stock,USD,1996-05-09,2026-11-06',
    'SPY,NYSE ARCA,ETF,USD,1993-01-29,2026-11-05',
    'BRKB,NYSE,Stock,USD,2017-09-08,2017-09-27', // delisted long ago
    'VFIAX,NMFQS,Mutual Fund,USD,2000-01-01,2026-11-06',
    'BABA,PINK,Stock,USD,2000-01-01,2026-11-06',
    '000001,SHE,Stock,CNY,2007-01-04,2026-11-06',
    'QQQ,NASDAQ,ETF,USD,1999-03-10,2026-10-25', // within 14 days of the newest date
    '',
  ].join('\r\n');
  assert.deepEqual(parseSupportedTickers(csv), [
    { symbol: 'AAPL', market: 'NASDAQ', kind: 'stock' },
    { symbol: 'BRK-B', market: 'NYSE', kind: 'stock' },
    { symbol: 'SPY', market: 'NYSE_ARCA', kind: 'etf' },
    { symbol: 'QQQ', market: 'NASDAQ', kind: 'etf' },
  ]);
  assert.throws(() => parseSupportedTickers('symbol,name\nAAPL,Apple'), SourceError);
});

test('Tiingo closes use the unadjusted close on the US trading day', () => {
  assert.deepEqual(
    parseTiingoCloses([
      { date: '2026-11-06T00:00:00.000Z', close: 230.5, adjClose: 229.1 },
      { date: '2026-11-05T00:00:00.000Z', close: null },
    ]),
    [{ date: '2026-11-06', close: '230.5' }],
  );
  assert.throws(() => parseTiingoCloses({ detail: 'Not found' }), SourceError);
});

test('the Eximbank USD rate drops thousands commas; an empty day is null; error codes fail', () => {
  assert.equal(
    parseEximUsd([
      { result: 1, cur_unit: 'JPY(100)', deal_bas_r: '905.1' },
      { result: 1, cur_unit: 'USD', deal_bas_r: '1,385.25' },
    ]),
    '1385.25',
  );
  assert.equal(parseEximUsd([]), null);
  assert.throws(() => parseEximUsd([{ result: 3 }]), /result code 3/);
});

test('the first file of a ZIP archive is read, deflated or stored', () => {
  const content = Buffer.from('ticker,exchange\nAAPL,NASDAQ\n');
  const zip = (method: 0 | 8) => {
    const data = method === 8 ? deflateRawSync(content) : content;
    const name = Buffer.from('supported_tickers.csv');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(content.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(0, 42);
    const centralAt = local.length + name.length + data.length;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt32LE(centralAt, 16);
    return Buffer.concat([local, name, data, central, name, end]);
  };
  assert.equal(firstZipEntry(zip(8)).toString(), content.toString());
  assert.equal(firstZipEntry(zip(0)).toString(), content.toString());
  assert.throws(() => firstZipEntry(Buffer.from('not a zip file at all, just text here')));

  // #193 A size in the list that does not match what is there is an error, not a shorter file.
  const withSizes = (method: 0 | 8, compressed: number, size: number) => {
    const archive = zip(method);
    const central = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    archive.writeUInt32LE(compressed, central + 20);
    archive.writeUInt32LE(size, central + 24);
    return archive;
  };
  const deflated = deflateRawSync(content).length;
  // Data said to run past the end of the download.
  assert.throws(() => firstZipEntry(withSizes(0, 10_000, 10_000)), /cut off/);
  // A stored or deflated file shorter than its listed size.
  assert.throws(
    () => firstZipEntry(withSizes(0, content.length - 5, content.length)),
    /not the size it should be/,
  );
  assert.throws(
    () => firstZipEntry(withSizes(8, deflated, content.length + 1)),
    /not the size it should be/,
  );
});

test('a source without a key is left out; PRICE_SOURCE=fake uses the fake for all', () => {
  const none = sourcesFromEnv({ KRX_API_KEY: '', TIINGO_API_KEY: '   ' });
  assert.deepEqual(none, {});
  const some = sourcesFromEnv({ KOREAEXIM_API_KEY: 'k' });
  assert.equal(some.fx?.name, 'KOREAEXIM');
  assert.equal(some.krx, undefined);
  const fake = sourcesFromEnv({ PRICE_SOURCE: 'fake', KRX_API_KEY: 'k' });
  assert.equal(fake.krx?.name, 'FAKE');
});

test('PRICE_SOURCE=fake is refused in production and other values are logged (#193)', () => {
  assert.throws(
    () => sourcesFromEnv({ PRICE_SOURCE: 'fake', NODE_ENV: 'production' }),
    /PRICE_SOURCE=fake cannot be used in production/,
  );
  assert.equal(sourcesFromEnv({ PRICE_SOURCE: 'fake', NODE_ENV: 'test' }).fx?.name, 'FAKE');
  const logged: Record<string, unknown>[] = [];
  const sources = sourcesFromEnv({ PRICE_SOURCE: 'Fake ', KOREAEXIM_API_KEY: 'k' }, (event) =>
    logged.push(event),
  );
  assert.equal(sources.fx?.name, 'KOREAEXIM');
  assert.deepEqual(logged, [
    {
      event: 'price_source_unknown',
      message: 'Unknown PRICE_SOURCE value; using the real sources',
    },
  ]);
  const quiet: Record<string, unknown>[] = [];
  sourcesFromEnv({ PRICE_SOURCE: '' }, (event) => quiet.push(event));
  assert.deepEqual(quiet, []);
});

test('source errors never carry the key or the URL', async (t) => {
  const secret = 'SECRET-KEY-123';
  const seen: { url: string; headers: Record<string, string> }[] = [];
  t.mock.method(globalThis, 'fetch', (url: string, init: { headers: Record<string, string> }) => {
    seen.push({ url: String(url), headers: init.headers });
    return Promise.resolve(new Response('oops', { status: 500 }));
  });
  const fx = koreaEximSource(secret);
  await assert.rejects(fx.usd('2026-11-06'), (error: Error) => {
    assert.ok(error instanceof SourceError);
    assert.ok(!error.message.includes(secret) && !error.message.includes('http'));
    return true;
  });
  const tiingo = tiingoSource(secret);
  await assert.rejects(tiingo.closes('AAPL', '2026-11-01', '2026-11-06'), (error: Error) => {
    assert.ok(!error.message.includes(secret));
    return true;
  });
  // Tiingo takes the key in a header, so it is not in the URL at all.
  assert.ok(!seen[1]!.url.includes(secret));
  assert.equal(seen[1]!.headers['Authorization'], `Token ${secret}`);
});

const reached = async () => {
  throw new Error('the request should have been rejected before the DB');
};
const noDb = { query: reached, connect: reached } as unknown as Pool;

for (const [query, error] of [
  ['', 'Enter a search term'],
  ['?q=%20%20', 'Enter a search term'],
  [`?q=${'가'.repeat(41)}`, 'The search term must be 40 characters or fewer'],
  ['?q=a&q=b', 'Enter a search term'],
] as const) {
  test(`search "${query.slice(0, 12)}" is a 400 before the DB`, async () => {
    await withApi(noDb, async (call) => {
      const response = await call(`/api/prices/securities${query}`);
      assert.equal(response.status, 400);
      assert.deepEqual({ error: response.data['error'] }, { error });
    });
  });
}

test('a malformed security id is a 400, to read or to open', async () => {
  await withApi(noDb, async (call) => {
    for (const response of [
      await call('/api/prices/securities/abc'),
      await call('/api/prices/securities/abc/view', { method: 'POST' }),
    ]) {
      assert.equal(response.status, 400);
      assert.deepEqual(response.data, { error: 'Invalid security ID' });
    }
  });
});
