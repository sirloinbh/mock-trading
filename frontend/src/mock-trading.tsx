import { useState } from 'react';

import { ChartBoundary } from './chart-boundary';
import { Skeleton } from './components/ui/skeleton';
import type { Health } from './health';
import { lazyChart } from './lazy-chart';
import { Page } from './page';

// #152 The sections are most of the app's code, so they load in their own file when the page is opened; the first load
// stays under the bundle budget. The page heading is not part of it: it is there at once and is never replaced.
const sections = lazyChart(() => import('./mock-sections').then((module) => module.MockSections));

export function MockTradingPage({ health }: { health: Health }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <Page title="Mock trading" health={health}>
      <ChartBoundary
        key={attempt}
        chart={sections}
        message="Could not load this page. Check the connection."
        loading={
          <div role="status" aria-label="Loading the page" className="flex flex-col gap-3">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        }
        onRetry={() => setAttempt((n) => n + 1)}
      >
        <sections.Chart />
      </ChartBoundary>
    </Page>
  );
}
