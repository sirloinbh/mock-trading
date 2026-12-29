import { Badge } from './components/ui/badge';
import { Notice } from './components/ui/notice';
import { langOf } from './format';
import { apiKey, useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { useLoadError } from './query-reads';

// #308 The day's Claude pick: the story, its effect on the economy, the reasoning, the stock, and the news
// behind it. Everything comes from the server; this card only shows it.

type Pick = {
  id: number;
  date: string;
  storyTitle: string;
  storySummary: string;
  economicEffect: string;
  reasoning: string;
  model: string;
  orderId: number | null;
  security: { id: number; symbol: string; name: string | null; market: string };
  news: { id: number; title: string; link: string; publisher: string | null }[];
};
/** How the day's run stands (backend/src/picks/store.ts, #155). `reason` is what went wrong, when something did. */
type Run = {
  status:
    | 'market_closed'
    | 'skipped_open_position'
    | 'no_news'
    | 'no_valid_pick'
    | 'picked'
    | 'buy_skipped_open_position'
    | 'buy_failed'
    | 'bought';
  reason: string | null;
};
type Data = { date: string; pick: Pick | null; run: Run | null };

const because = (run: Run) => (run.reason ? `: ${run.reason.replace(/\.$/, '')}.` : '.');

/** Why there is no pick today. */
function noPickText(run: Run | null) {
  switch (run?.status) {
    case 'market_closed':
      return 'No pick today. The Korean market is closed.';
    case 'skipped_open_position':
      return 'No pick today. A position was open this morning, so there was no free cash for a pick. Claude picks again on the next trading morning without an open position.';
    case 'no_news':
      return 'No pick yet today. No news has been collected to pick from.';
    case 'no_valid_pick':
      return `No pick today. Claude gave no pick that can be used${because(run)}`;
    default:
      return 'No pick yet today. Claude picks at 08:00 on weekdays, after the morning news is collected.';
  }
}

/** Why the stored pick is not bought, or null when it only waits for the market. */
function notBoughtText(run: Run | null) {
  if (run?.status === 'buy_failed') {
    return `The last try to buy it failed${because(run)} The app tries every minute from 09:00 to 15:20.`;
  }
  if (run?.status === 'buy_skipped_open_position') {
    return 'It was not bought because another position is open.';
  }
  return null;
}

const pickKey = apiKey('/api/picks');

export function DailyPick() {
  const read = useApiQuery<Data>(pickKey, '/api/picks');
  const notices = useNotice();
  const { notice } = notices;
  useLoadError(read.error, notices, "Could not load today's pick");
  const pick = read.data?.pick;
  const run = read.data?.run ?? null;
  const notBought = pick?.orderId === null ? notBoughtText(run) : null;

  return (
    <section aria-labelledby="daily-pick-title" className="flex flex-col gap-3">
      <h2 id="daily-pick-title" className="text-body font-semibold">
        Today&apos;s Claude pick
      </h2>
      <p className="text-body-sm text-muted-foreground">
        The pick is bought automatically with all the available cash of the mock account, after the
        market opens at 09:00.
      </p>
      <Notice id="daily-pick-notice" notice={notice} />
      {!read.data ? (
        notice?.kind === 'error' ? null : (
          <p className="text-body-sm text-muted-foreground">Loading today&apos;s pick</p>
        )
      ) : !pick ? (
        <p className="text-body-sm">{noPickText(run)}</p>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold break-words">
              <span lang={langOf(pick.security.name ?? '')}>
                {pick.security.name ?? pick.security.symbol}
              </span>
              <span className="ml-2 text-body-sm font-normal text-muted-foreground">
                {pick.security.symbol}
              </span>
            </p>
            <Badge variant="secondary">{pick.orderId === null ? 'Not bought yet' : 'Bought'}</Badge>
          </div>
          {notBought ? <p className="text-body-sm">{notBought}</p> : null}
          <dl className="flex flex-col gap-2 text-body-sm">
            {(
              [
                ['Story', `${pick.storyTitle}. ${pick.storySummary}`],
                ['Effect on the economy', pick.economicEffect],
                ['Why this stock', pick.reasoning],
              ] as const
            ).map(([label, text]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd lang={langOf(text)} className="break-words">
                  {text}
                </dd>
              </div>
            ))}
          </dl>
          {/* A pick restored from an older backup file has no headlines (#141). */}
          <div hidden={pick.news.length === 0}>
            <p className="text-body-sm text-muted-foreground">News behind it</p>
            <ul className="list-disc pl-5 text-body-sm">
              {pick.news.map((item) => (
                <li key={item.id} className="break-words">
                  <a
                    href={item.link}
                    lang={langOf(item.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {item.title}
                  </a>
                  {item.publisher ? (
                    <>
                      {' '}
                      (<span lang={langOf(item.publisher)}>{item.publisher}</span>)
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
