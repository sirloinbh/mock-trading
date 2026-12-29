# Price and exchange rate sources

> Copied from money-ledger on 2026-12-30 (#161), when the price code had already moved here (sirloinbh/money-ledger#1226). This copy is the one to update. Issue numbers without a link and the screens it names (assets, settings) are money-ledger's.

Last updated: **2026-11-08 (Asia/Seoul)**. Decision issue: [#36](https://github.com/sirloinbh/money-ledger/issues/36). US ticker list and implementation: [#51](https://github.com/sirloinbh/money-ledger/issues/51).

## Decision (confirmed by the user on 2026-11-06)

| Item             | Decision                                                                            |
| ---------------- | ----------------------------------------------------------------------------------- |
| Target markets   | Start with Korean stocks (KOSPI, KOSDAQ, ETFs) and US stocks                        |
| Price type       | Use only the **closing price**, fetched once a day. No intraday or real-time prices |
| Mock trade fills | Fill at the **latest stored closing price** at the time of the order                |
| Cost             | Prefer free sources                                                                 |
| Korean source    | KRX Open API: daily trading data for KOSPI, KOSDAQ, and ETFs                        |
| US source        | Tiingo End-of-Day API (free Starter plan)                                           |
| KRW/USD rate     | Korea Eximbank current exchange rate API, USD basic rate                            |
| Key issuance     | The user does it: [#85](https://github.com/sirloinbh/money-ledger/issues/85)        |

## Candidate comparison

The research date is 2026-11-06. The "Confirmed" column shows the level of evidence. **Official** means a value read directly from the provider's page, and **Secondary** means a value seen only in a blog or a library's docs. Recheck secondary values against the official guide after the keys are issued (#85, #47).

### Korean stocks

| Source                                                                                                                           | Data and update time                                                                                       | Call limit                                  | Cost and terms                                                                                                                  | Confirmed                 | Verdict                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **KRX Open API** ([openapi.krx.co.kr](https://openapi.krx.co.kr))                                                                | Daily trading data by market (ticker code, name, open, high, low, close). Updated around 8 AM the next day | 10,000 calls per day per key. 429 above     | Free. After getting a key, apply for each API and get approved (about 1 day). Non-commercial personal use, attribution required | Secondary                 | **Adopted.** It is the exchange's original data and the fastest to update among sources needing no account |
| Public Data Portal, Financial Services Commission stock price info ([15094808](https://www.data.go.kr/data/15094808/openapi.do)) | Relays KRX data once a day. Updated after 1 PM on the business day after the base date                     | 10,000 calls (per day) on a dev account     | Free. Korea Open Government License type 4 (attribution, no commercial use, no changes)                                         | Official, limit secondary | Backup. Use it if KRX approval is blocked                                                                  |
| Korea Investment & Securities KIS Open API                                                                                       | Intraday and real-time prices, and the same-day close                                                      | Per-second limit (not officially confirmed) | Free, but needs a **brokerage account** and an app key                                                                          | Secondary                 | Excluded. We only use closing prices, so there is no reason to open an account                             |
| Portal page scraping (Naver Finance and similar)                                                                                 | Intraday prices                                                                                            | None (unofficial)                           | Automated scraping risks violating the terms                                                                                    | -                         | Excluded                                                                                                   |

### US stocks

| Source                                                          | Data                               | Call limit                                                       | Cost and terms                                                                         | Confirmed                                       | Verdict                                                              |
| --------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| **Tiingo** ([pricing](https://www.tiingo.com/about/pricing))    | US stock and ETF daily close (EOD) | 50 per hour, 1,000 per day, 500 tickers per month, 1GB per month | Free Starter. "Your own personal use" (internal use)                                   | Limits official, EOD in the free tier secondary | **Adopted.** The free limits are plenty for a personal portfolio     |
| Alpha Vantage ([premium](https://www.alphavantage.co/premium/)) | US stock daily prices              | 25 per day                                                       | Free. Real-time and 15-minute delayed data need a paid plan and a separate entitlement | Official                                        | Backup. With more than 25 tickers you cannot fetch them all in a day |
| Finnhub                                                         | Current price, daily candles       | 60 per minute (varies by material)                               | There are reports that the free tier blocks daily candle access                        | Secondary                                       | Excluded. It is uncertain whether daily closes are free              |
| Yahoo Finance (unofficial API)                                  | Korean and US prices               | Unofficial                                                       | Not a public API, and automated scraping risks violating the terms                     | -                                               | Excluded                                                             |

### KRW/USD exchange rate

| Source                                                                             | Data and update time                                             | Call limit               | Cost               | Confirmed | Verdict                                                |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------ | ------------------ | --------- | ------------------------------------------------------ |
| **Korea Eximbank current exchange rate API** (`oapi.koreaexim.go.kr`, `data=AP01`) | Basic rate per currency. Announced around 11 AM on business days | 1,000 per day            | Free               | Secondary | **Adopted**                                            |
| Bank of Korea ECOS statistics API                                                  | Daily statistics of the KRW/USD basic rate                       | Not officially confirmed | Free, key required | Secondary | Backup. Use it if the Eximbank API is blocked for long |

According to the Eximbank notice, the old domain `www.koreaexim.go.kr` was shut down on 2026-04-30. Use only the new domain `oapi.koreaexim.go.kr`. If you call on a non-business day or before 11 AM, you get an empty value. In that case use the last stored rate.

### US ticker list (#51)

The research date is 2026-11-08. **Checked directly** means a value from a file we downloaded and opened.

| Source                                                                                                                         | Company name | Key                                                     | Terms of use                                                                                                                   | Update                                                | Size and delisting                                                                                                                                                                                             | Confirmed                                                                | Verdict                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **Tiingo `supported_tickers.zip`** ([EOD docs 2.1.3](https://www.tiingo.com/documentation/end-of-day))                         | No           | Not needed (downloads without a token)                  | Not stated in the docs. We assume Tiingo's terms ("your own personal use") apply                                               | Docs: "updated daily"                                 | 0.8MB (compressed), 109,000 rows. Columns `ticker,exchange,assetType,priceCurrency,startDate,endDate`. Delisted tickers stay with a past `endDate`                                                             | Columns and row count checked directly, update official, terms secondary | **Adopted.** It is already the chosen source, so no new source is added. There is no name, so US tickers are found only by ticker |
| Nasdaq Trader `nasdaqlisted.txt`, `otherlisted.txt` ([definitions](https://www.nasdaqtrader.com/trader.aspx?id=symboldirdefs)) | Yes          | Not needed                                              | The definitions page has no terms text. We could not check the original of the "Disclaimer" link                               | Official: "updated periodically through-out each day" | About 13,000 rows in the two files together, 0.9MB. Columns are separated by pipe characters, with `ETF` and `Test Issue` columns. It is a current listing, so delisted tickers seem to be missing (secondary) | Columns and row count checked directly, update official                  | Candidate. Easiest if name search becomes necessary. Check the terms of use first                                                 |
| SEC `company_tickers.json` ([EDGAR access guide](https://www.sec.gov/os/accessing-edgar-data))                                 | Yes          | No key, but the User-Agent must state a contact (email) | Official: "Please declare your user agent in request headers", 10 per second. It says accuracy and coverage are not guaranteed | Official: "periodically"                              | A User-Agent without an email got 403, so we could not download it. We could not check whether ETFs are included                                                                                               | Only the access terms are official                                       | Candidate. A contact must be sent, and ETFs may be missing                                                                        |

- How US tickers are searched (user decision on 2026-11-08, #51): Korean and US tickers go in the same securities table, and search is done only in the DB. The US list is built by downloading `supported_tickers.zip` once a week and keeping only Stock and ETF entries on NYSE, NASDAQ, and NYSE ARCA that are in USD and still trading. "Still trading" means the latest `endDate` in the file is within 14 days. In the 2026-11-08 file that is about 12,000 entries.
- US tickers are searched only by ticker. The company name is fetched with the meta API (`/tiingo/daily/<ticker>`, 1 call) the first time the detail is opened and stored, and from then on the ticker can also be found by name. The screen says "Search US tickers by ticker symbol".
- A US ticker that drops out of the list is not deleted, only removed from search, because prices and holding records may point at it. If the new list is smaller than half the current number of active tickers, treat it as a broken file and do not store it.

### Delisted and halted Korean tickers (#97)

This is a user decision from 2026-11-08.

- A day on which the KRX response is not empty counts as a business day for that market. If a ticker is missing from that market's response for **10 business days in a row**, it becomes inactive (`active = false`).
  - A row whose closing price comes as `-` or 0 also counts as a missing day.
  - **A row with no trades counts as a missing day (user decision on 2026-11-23, [#102](https://github.com/sirloinbh/money-ledger/issues/102)).** A row with `ACC_TRDVOL` = 0 and `TDD_OPNPRC` = 0 is left out like a missing row: its close is not stored and `krx_last_seen` does not move. Real answers show KRX keeps listing a halted ticker at its last close this way, for example `000300` DH오토넥스 with close 4200, open 0 and volume 0 on 2026-11-13 and 2026-11-19. 24 KOSPI and 86 KOSDAQ rows on 2026-11-19 and 13 ETF rows on 2026-10-30 looked like this. Very illiquid ETFs with no trades on a day fall under the same rule, so 10 market days in a row without a trade make them inactive too; one trade makes them active again.
  - Volume 0 alone or open 0 alone is not the rule; both must be 0.
  - Holidays (empty responses) do not count as business days.
- Inactive tickers are removed from search, and buying is rejected (#52). Selling is allowed.
- The holdings screen (#53) and the ticker detail show "Trading halted" and the last close.
- If the ticker appears in a response again, it becomes active again.
- A US ticker that drops out of the Tiingo list also gets `active = false`, so the "Trading halted" label applies to both Korean and US tickers.
- Implementation: business days are stored in `krx_market_days`, and the last business day a ticker appeared is stored in `securities.krx_last_seen` (migration 012).
  - If `krx_last_seen` is earlier than the earliest of that market's most recent 10 business days, the ticker becomes inactive.
  - Fetching the same day again does not count it twice. The check uses the most recent 10 stored business days, not the day just stored. So fetching a past date later does not bring a missing ticker back to life.
  - The check does not run right after migration 012 is applied. Tickers that have already been missing for more than 10 business days are cleaned up at the next KRX store.

## How and when to fetch

- Fetch the Korean close, the US close, and the exchange rate all together **every day at 12:00 (Asia/Seoul)**. It runs on weekends too, so the US Friday close (which comes out early Saturday morning in Korea) does not wait until Monday.
  - The Korean close comes out around 8 AM the next day, and the exchange rate around 11 AM on business days. The US close comes out after the market ends, in the early morning Korean time.
- The dates to request, per source, run **from the day after the last confirmed date to the most recent date**. A "confirmed date" is a day when we got a value or recorded "no new value". However, the **most recent date counts as confirmed only when we got a value**. The value for that day may not be out yet, so if it is empty we request it again at the next fetch (#51 review). For the US close, if the most recent date is a Saturday or Sunday, it counts as confirmed even when empty. There is no close on weekends, so we avoid calling again on every hourly retry.
  - The most recent date is yesterday's Korean date for Korean closes, and today's Korean date for the exchange rate.
  - For the US it is the US Eastern date at fetch time. At 12:00 Korean time it is the day before the Korean date, and the US market has already closed that day. The US market closes at 05:00 to 06:00 Korean time regardless of daylight saving time.
  - Even if the server was off for several days, it fills in the missed days. However, it does not request days earlier than 10 days before the most recent date. If there is no confirmed date yet (first run), it requests the most recent 10 days and stores all the values it gets.
- An empty response is not a failure. It means a holiday or that there is no value for that day, so record "no new value" and count that date as confirmed.
- Retry only on an HTTP error or a timeout. Retry every hour until 18:00. If the server was off at 12:00, fetch once the next time it starts.
- **What is fetched**
  - Korea: call once a day per market (KOSPI, KOSDAQ, ETF) and store the closes of **all tickers**. That is about 3,000 to 4,000 rows a day, and the number of calls equals the number of markets regardless of the number of tickers. So even a Korean ticker searched for the first time already has a close.
  - US: one call is needed per ticker, so only **tracked tickers** are fetched. Tracked tickers are held assets (#47), tickers held in mock investing (#53), and tickers whose detail was opened within the last 30 days (#51).
  - If you open the detail of a US ticker that is **not tracked**, or register it as an asset, the latest close is fetched once on the spot and the ticker is added to the tracked tickers. For an asset, that fetch runs right after the save is answered, so a slow Tiingo never holds up the save; the next list load shows the close (#187). A ticker that dropped out after 30 days is handled the same way when opened again.
  - Opening a detail on the screen is a `POST /api/prices/securities/:id/view`; only that request fetches and tracks. `GET /api/prices/securities/:id` reads stored data only, so a link preview or someone walking ids spends no calls (#98). A ticker that is not tracked yet is added only while fewer than 450 US tickers are tracked (all three kinds together), under Tiingo's free 500 tickers a month. Past that it is neither fetched nor tracked, and the screen says so; a stored close is still shown.
  - The Tiingo limit (50 per hour) is shared by on-the-spot fetches and the daily fetch. The daily fetch uses at most 40 per hour, leaving 10 for on-the-spot fetches. Over the limit, the detail screen shows "No price. Try again shortly".
  - A ticker Tiingo does not have (404) is not called for 7 days after the last call, by the daily fetch or by an on-the-spot fetch, and is answered as a ticker the price source cannot find. The daily fetch writes no failure log when it skips it (#96).
  - A US ticker with no close at all (for example, a halted ticker that returns an empty answer) is not called again within 1 hour of the last call when its detail is reopened, and the previous result is shown. The daily fetch keeps retrying every hour as before (#96).
  - The free tier also has a "500 tickers per month" limit. We expect a personal portfolio not to exceed it even with tracked and on-the-spot tickers combined, so we do not block it separately.
- One price record stores the **ticker, base date (trading day), close, currency, source, and fetched time**. If the same ticker and base date come again, it is overwritten.
  - The close is the unadjusted close. For Tiingo, use `close`, not `adjClose`. Handling corporate actions such as stock splits is out of scope.
  - The base date of a US close is the US trading day (US Eastern date). The screen shows that date too.
- One exchange rate record stores the **base date and the USD basic rate**.
- The unit price and exchange rate formats follow [service rules in AGENTS.project.md](../AGENTS.project.md) (money rule). The close is `numeric(20,4)` plus `currency`, and the exchange rate is `numeric(12,4)`.
- The Korean ticker list (ticker code and name) is filled from the daily trading data response. The US ticker list is filled weekly from the Tiingo file, as described in "US ticker list (#51)" above.

## Mock trade fill price

- An order fills at the **latest stored closing price** at that moment. The order record keeps the fill price together with the base date of that close.
  - The Korean close of day D is stored at 12:00 on day D+1. So on the morning of day D+1, orders fill at the close of day D-1.
- The trading-day exchange rate for US stocks (`fx_rate` in AGENTS.project.md) is the **latest stored basic rate at order time**. The order record also keeps the exchange rate base date.
- You cannot order a ticker that has no stored close. Korea fetches all tickers, so this only applies on about the first day of a new listing. For the US, the close is fetched on the spot when the detail is opened.
- If there is no stored exchange rate, you cannot order US stocks, because a USD trade row cannot be stored without an exchange rate (AGENTS.project.md `CHECK ((currency = 'KRW') = (fx_rate IS NULL))`).
- You can order with a close whose base date is old. The order screen shows the base date.
- There is no separate dollar cash (user decision on 2026-11-08, #52). Buying and selling use the account's single KRW cash balance, and for US stocks `amount_krw = round(quantity × fill price × fx_rate)` is computed in SQL `numeric` using the latest basic rate at order time. The fee rate is an account setting (default 0), and tax is not included. Quantity is a whole number of shares. The implementation is `backend/src/mock/orders.ts`.

## Storing API keys

- Keys are read only from the server environment variables `KRX_API_KEY`, `TIINGO_API_KEY`, and `KOREAEXIM_API_KEY`.
  - Locally, keep them in `.env`, which is not uploaded to Git (it is already in `.gitignore`).
  - In `.env.example`, keep only the names without values.
- Keys are used only in the backend.
  - Do not put them in screen responses, logs, or error messages.
  - For sources that support header authentication, send the key in a header, not in the URL, because the URL can end up inside an HTTP error object. Tiingo uses `Authorization: Token ...`.
  - For sources that need the key in the URL, remove the key parameter from the URL before leaving it in a log or an error.
- Where the deployed environment stores them is decided when deployment is connected. Deployment is not connected now.
- If a key is missing or an empty string, treat it as not set. The server then skips that source and records "Price source is not configured". A missing key does not stop the server.

## Implementation (#51)

The shared module is `backend/src/prices/`, and the table is in `database/migrations/009_prices.sql`. Mock investing (#52 to #54) and the asset current price (#47) use it together.

| File                                  | What it does                                                                                                                                                                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sources.ts`                          | The source interface and the shared request function. Does not put the URL or key in error messages                                                                                                                              |
| `krx.ts`, `tiingo.ts`, `koreaexim.ts` | The real sources. The KRX key goes in the `AUTH_KEY` header, the Tiingo key in the `Authorization` header, and the Eximbank key in the URL (not left in errors)                                                                  |
| `fake.ts`                             | A fake source that needs no key. Weekends are empty (like holidays), and the price changes by date                                                                                                                               |
| `fetch.ts`                            | The daily fetch. For each source, it fetches within the last 10 days starting the day after the last confirmed date                                                                                                              |
| `scheduler.ts`                        | `runIfDue`: the due check (12:00 start, once an hour, retries until 18:00, "done today" from the state table). Safe to run twice: a session advisory lock makes a caller that arrives during a run return without running (#193) |
| `jobs.ts`                             | The pg-boss queue `daily-prices` (`singleton`, cron `0 12-18 * * *` Asia/Seoul) whose handler calls `runIfDue`. `server.ts` also sends one job at start, so a server that was off at 12:00 fetches once (project-standards#556)  |
| `store.ts`                            | Table reads and writes, the tracked tickers (`trackedUsSecurities`), and the Tiingo call limit (`reserveCall`)                                                                                                                   |
| `router.ts`                           | `GET /api/prices/securities?q=` (search) and `GET /api/prices/securities/:id` (detail; a US ticker that is not tracked is fetched on the spot)                                                                                   |

- Environment variables: with `PRICE_SOURCE=fake`, all three sources use the fake. The server refuses to start with it when `NODE_ENV=production`, where fake closes would be stored as real ones; any other non-empty value is logged (`price_source_unknown`) and the real sources are used (#193). With `PRICE_JOBS=off` (or `JOBS_MODE=off`), pg-boss is not started and the daily fetch does not run (when you start one more server on the same DB). `JOBS_MODE=send` only queues jobs. Job status: `GET /api/jobs/status`, behind the shared sign-in.
- A failure in one source, including a DB error while reading or saving its state, is logged and recorded for that source only; the run goes on with the others and retries the failed one in the next hour (#193). A KRX answer whose items lack the code, name, close, open or volume fields is a failure, not an empty day, so a changed format cannot mark trading days as checked. A Tiingo 404 is stored as the `price_fetch_state.not_found` flag, not recognized from the message text. A failed fetch of a price, the exchange rate or the base rate writes a JSON line with `"level":"error"`, so the daily server report (`deploy/report.sh`) counts it and sends its fail signal; a ticker Tiingo does not know is only a `warn` (#579). The hourly job itself still ends as ok: the error lines already raise the alert, and a failed job would report the same cause twice.
- Tiingo calls are recorded in `price_api_calls`, and the calls within the last hour are counted. The daily fetch uses up to 40, and the on-the-spot fetch from the screen up to 50. The count survives a server restart.
- `trackedUsSecurities` adds the assets linked to a US ticker with a quantity from #47, and the US tickers held by open mock investing accounts from #53 (holdings of closed accounts are excluded).
- **KRX checked with the real key (2026-11-23, #102).** The address `data-dbg.krx.co.kr/svc/apis/{sto/stk_bydd_trd, sto/ksq_bydd_trd, etp/etf_bydd_trd}?basDd=YYYYMMDD` with the `AUTH_KEY` header answers `OutBlock_1`, whose rows have these fields, every value a string (numbers with thousands commas):
  - Stocks: `BAS_DD`, `ISU_CD`, `ISU_NM`, `MKT_NM`, `SECT_TP_NM`, `TDD_CLSPRC`, `CMPPREVDD_PRC`, `FLUC_RT`, `TDD_OPNPRC`, `TDD_HGPRC`, `TDD_LWPRC`, `ACC_TRDVOL`, `ACC_TRDVAL`, `MKTCAP`, `LIST_SHRS`. ETFs add NAV and index fields.
  - `ISU_CD` is already the 6-character short code (`005930`, `0184E0`). There is no `ISU_SRT_CD`.
  - A day's data comes out on the next business day, so the latest date asked is yesterday.
  - Weekends and holidays: the stock endpoints answer no rows. The ETF endpoint answered 1,183 rows with `BAS_DD=20261031` for Saturday 2026-10-31 (and the same for Sunday 2026-11-01), but every price and volume in them was empty. The parser drops rows without a close, so such an answer stores no closes and no market day; only trading days are stored.
  - The parser reads `ISU_CD`, `ISU_NM`, `TDD_CLSPRC`, `TDD_OPNPRC` and `ACC_TRDVOL`. An answer whose rows lack any of them is a failure (#193), so a format change cannot quietly keep halted tickers buyable.
- **Eximbank not verified with a real key yet (2026-11-08).** Its response fields (`deal_bas_r`, `result`) were used as the secondary sources describe them. Once we have the key, we recheck against real responses. The Tiingo price and meta API fields match the official docs, and the ticker list file was downloaded and checked directly.

## What the screen shows when prices cannot be fetched

"Stale" is based on **calendar days**. If `(today's Asia/Seoul date) - base date > 5 days`, the value is treated as stale. It applies the same way to closes and exchange rates.

| Situation                                                    | Screen                                                                                                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A stored close exists and is not stale                       | Value at the close and show "Close as of M/D"                                                                                                        |
| A stored close exists but is stale                           | Value at the last close and show "Price delayed · close as of M/D"                                                                                   |
| No stored close, but a manually entered current price exists | Value at the manual entry and show "Manual entry · M/D"                                                                                              |
| Neither a stored close nor a manual entry                    | Show "No price" instead of the value. Leave the asset out of the valuation total and say that some assets are left out                               |
| The exchange rate is stale (US assets)                       | Convert at the last rate and show "Rate delayed · as of M/D"                                                                                         |
| No exchange rate (US assets)                                 | Show "No exchange rate" instead of the KRW value and leave it out of the total. The dollar value is still shown                                      |
| The last fetch failed                                        | Show the last value by the rules above. The failure and its time are kept in the server log as an error, which the daily server report counts (#579) |

- **A manual entry is used only when there is no fetched close.** Assets without a source (real estate, unlisted, and so on) and tickers that have not received a close yet fall here. If a fetched close exists, the fetched close is used even when it is stale.
- For assets (#47), a stock linked to a ticker uses the fetched close, and unlinked stocks and other assets use the manually entered current price per unit (decided on 2026-11-10). If a linked ticker has no close yet, the manual entry is not mixed in; it shows "No price" and is left out of the total. The implementation and display are in [docs/changes/47-asset-valuation.md](https://github.com/sirloinbh/money-ledger/blob/main/docs/changes/47-asset-valuation.md).
- "5 days" is chosen so that a weekend or a three-day holiday such as Saturday, Sunday, and Monday does not look like a delay. When a weekday closure lasts three days, as with Lunar New Year or Chuseok, "Price delayed" shows for a day or two.

## To revisit later

- If intraday prices become necessary, review the Korea Investment & Securities Open API again. It requires opening an account.
- Funds other than Korean ETFs, crypto, and overseas markets other than the US are out of scope.
- For delisted or halted tickers, the fetched close always takes priority, so it cannot be replaced by a manual entry. If it becomes necessary, consider a per-ticker setting that prefers the manual entry.

## Live prices (KIS)

Added for mock investing v2 ([#303](https://github.com/sirloinbh/money-ledger/issues/303), [#305](https://github.com/sirloinbh/money-ledger/issues/305)). This extends the "closing price only" decision above for Korean stocks in mock trading: all-in buys, sells and the day trade check need prices during the day. Daily closes for valuation stay as they are.

The values below come from the KIS Open API guide as recalled by the agent, **not** checked against a live account: the key is still pending ([#304](https://github.com/sirloinbh/money-ledger/issues/304)). Confidence is **Secondary**. Recheck every row after the first real call and fix this table.

| Item              | Value                                                                                                                                                                                                                                 | Confirmed |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Host              | `https://openapi.koreainvestment.com:9443` (real account)                                                                                                                                                                             | Secondary |
| Access token      | `POST /oauth2/tokenP` with `grant_type=client_credentials`, `appkey`, `appsecret`. Answer has `access_token` and `expires_in` (about 24 hours). Asking again soon returns the same token, and issuing is limited (about 1 per minute) | Secondary |
| Current price     | `GET /uapi/domestic-stock/v1/quotations/inquire-price`, `tr_id` `FHKST01010100`, query `FID_COND_MRKT_DIV_CODE=J`, `FID_INPUT_ISCD=<6-digit code>`. Price in `output.stck_prpr`                                                       | Secondary |
| Order book        | `GET /uapi/domestic-stock/v1/quotations/inquire-asking-price-exp-ccn`, `tr_id` `FHKST01010200`, same query. `output1` has `askp1..10` (ask prices, lowest first), `bidp1..10`, `askp_rsqn1..10`, `bidp_rsqn1..10`                     | Secondary |
| Headers           | `authorization: Bearer <token>`, `appkey`, `appsecret`, `tr_id`, `custtype: P`                                                                                                                                                        | Secondary |
| Call limit        | About 20 calls per second per account on a real account (2 on a mock-investing account). Error `EGW00201` or HTTP 429 when exceeded                                                                                                   | Secondary |
| Errors            | `rt_cd` other than `"0"` with `msg_cd`: `EGW00201` rate limit, `EGW00123` token expired, `EGW00103` / `EGW00105` bad app key or secret                                                                                                | Secondary |
| Outside the hours | Every order book level is `0`                                                                                                                                                                                                         | Secondary |

How the app uses it:

- `backend/src/prices/kis.ts` keeps one access token in memory, renews it 5 minutes before it expires, and lets callers that arrive together wait for the same token request. An `EGW00123` answer drops the token and retries once. The app secret and token are never stored in the DB, logged or put in an error message.
- One quote is two calls (current price and order book). Prices stay won decimal strings.
- `lastPrice(symbol)` is one call to the current-price endpoint alone. It works when the market is closed (then it is the last close), unlike `quote`, which reports an empty order book as market closed. It returns when it was read, not when it was traded: the answer's own trade time field has not been checked against a real account (#304). Use it for after-hours values and for the per-minute day trade check (#309).
- Errors map to `bad_key` (502), `rate_limit` (429), `market_closed` (409, both sides of the book are empty) and `unavailable` (502).
- `KIS_APP_KEY` and `KIS_APP_SECRET` turn it on. `PRICE_SOURCE=fake` uses `prices/kis-fake.ts` instead (not in production). With neither, `GET /api/mock/quotes/:securityId` answers 503.
- Korean securities only. KIS calls are made when a person or a job asks; nothing polls on its own in this issue.

## KRX holidays (#321)

The research date is 2026-11-24. The v2 jobs (morning keep-or-sell #310, day trade checks #309, news #306, pick #308) run only on KRX business days, so they need the closed days ahead of time. `krx_market_days` (#97) only learns a day after its data arrives, which is too late. **Secondary** means a value seen only in search results or a blog; nothing here was read from an answer of a real account.

| Source                                                                                                                                                                                     | Data                                                                                                       | Key and cost                                                    | KRX-only closures (Labour Day May 1, last business day of the year)          | Confirmed                                                                             | Verdict                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **KIS 국내휴장일조회** (`GET /uapi/domestic-stock/v1/quotations/chk-holiday`, `tr_id CTCA0903R`, query `BASS_DT=YYYYMMDD`; each row has `bass_dt` and `opnd_yn`, whether the market opens) | A list of calendar days from the base date, about a month per call. The exchange's own open or closed flag | The KIS app key and secret already needed for #305 (no new key) | Included, because it is the market's own flag                                | Endpoint, `tr_id`, `BASS_DT`, `opnd_yn`: secondary. Mock-trading domain not supported | **Adopted.** One source, no new key. The official example asks for one call a day at most, which a monthly read respects |
| Public Data Portal special-day API (Korea Astronomy and Space Science Institute, `getRestDeInfo`)                                                                                          | Public holidays and substitute holidays by year and month                                                  | A separate data.go.kr service key, free                         | **Missing**: Labour Day and the year-end closing day are not public holidays | Secondary                                                                             | Backup. Would need the two rules below and a second key (#304)                                                           |
| KRX Data Marketplace holiday page                                                                                                                                                          | A web page of the year's closures                                                                          | None                                                            | Included                                                                     | Secondary                                                                             | Excluded. A page to scrape, not an API; automated scraping risks violating the terms                                     |

How the calendar is filled (`backend/src/prices/krx-calendar.ts`, migration 047):

- `krx_holidays` rows have a `source`: `kis` (read from KIS), `rule` (computed by the app), or `manual` (added by hand).
- **Rules** (no key needed, so they hold before #304 is done): Labour Day when May 1 is a weekday, and the last weekday of December. They are added for this year and the next on every run.
- **KIS** is read once the last read is older than 25 days, from today to the end of next year (about 25 calls, one page after another). A failed or empty read changes nothing and is tried again the next day (the job runs daily at 06:00 KST). When it works, the `kis` rows of the range read are replaced as a whole, so a day KIS later reports as open goes away. `manual` and `rule` rows are never changed or removed by it.
- **One function** answers "is this a KRX business day": `isBusinessDay(db, date)` in the same file (a weekday that is not in `krx_holidays`). Every v2 job calls it; do not write another weekday check.
- KIS may not know the next year's closures far ahead; the daily gate means the read repeats about monthly and picks them up when KIS publishes them.
- Not confirmed against a real account: waiting on #304. If KIS rejects the call, the rules and manual rows still work, and the problem shows in the log as a failed `krx-holidays` job.

## Base rate (ECOS)

Added for the return comparison of the mock account ([#294](https://github.com/sirloinbh/money-ledger/issues/294), user decision 2026-11-24: a deposit at the Bank of Korea base rate, applied as it changes). No index source is used: the user dropped KOSPI and S&P 500 from the comparison.

The values below come from the ECOS Open API guide as recalled by the agent, **not** checked with a real key: the key is still pending ([#304](https://github.com/sirloinbh/money-ledger/issues/304)). Confidence is **Secondary**. Search results disagreed about the table code, so recheck the table and item codes with `StatisticTableList` and `StatisticItemList` on the first real call and fix this table.

| Item         | Value                                                                                                                                                                                             | Confirmed |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Request      | `GET https://ecos.bok.or.kr/api/StatisticSearch/<key>/json/kr/1/10000/722Y001/D/<yyyymmdd>/<yyyymmdd>/0101000` (table 722Y001, daily cycle, item 0101000 = the base rate). The key is in the path | Secondary |
| Answer       | `StatisticSearch.row[]` with `TIME` (`YYYYMMDD`) and `DATA_VALUE` (annual percent as text). The parser accepts one row per day or only the days the rate changed                                  | Secondary |
| No data      | `RESULT.CODE` `INFO-200`: an empty list, not a failure                                                                                                                                            | Secondary |
| Other errors | Any other `RESULT.CODE` (for example `ERROR-100`, a bad key) is a failure; only the code is kept in the message, never the URL or key                                                             | Secondary |
| Limits       | One call a day is far below the limits seen in secondary sources (about 1,000 a day, 300 in 3 minutes)                                                                                            | Secondary |

How the app uses it:

- `backend/src/prices/ecos.ts` is the source, `backend/src/benchmark-fetch.ts` the daily job (queue `benchmarks`, hourly from 12:30 to 18:30 Asia/Seoul, half an hour after the price fetch; the next hour is the retry). The first run asks from 2020-01-01 so the rate in effect at any account start is known; later runs ask from the day after the last checked day to today. An empty answer counts as checked.
- Rows go to `base_rates` (`effective_date`, `rate_pct numeric(7,4)`), one per published day. The rate in effect on a day is the latest row on or before it. Fetch state is in `price_fetch_state` under source `ECOS`, scope `BASE_RATE`.
- `ECOS_API_KEY` turns it on. `PRICE_SOURCE=fake` uses a fake that answers 2.5% since 2025-05-29 (not in production). With neither, the deposit comparison shows "No rate yet".

## Benchmarks for the account return

`GET /api/mock/accounts/:accountId/return` answers the time-weighted return of the account and three benchmarks over the same days (from the first value of the period to its last value), as percent strings rounded to 2 places in SQL `numeric`:

| Benchmark                              | How                                                                                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deposit at the Bank of Korea base rate | For each day after the start, `1 + rate / 100 / 365` with the rate in effect that day, multiplied together. `null` when a day has no rate (no row on or before the start) |
| Warren Buffett, 20% a year             | `(1 + 0.20) ^ (days / 365) - 1`                                                                                                                                           |
| Renaissance fund, 66% a year           | `(1 + 0.66) ^ (days / 365) - 1`                                                                                                                                           |

The two fixed yearly rates are in one place, `fixedBenchmarks` in `backend/src/benchmark.ts`. They are the user's chosen reference points, not market data. With no period yet (no value after the start) every benchmark is `null`.
