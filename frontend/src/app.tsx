import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomeIcon } from 'lucide-react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { AppShell, type NavItem } from './components/layout/app-shell';
import { Toaster } from './components/ui/sonner';
import { healthText, useHealth } from './health';
import { AccountActions, SignInGate } from './sign-in';

// Every page URL lives here (docs/directory-rules.md in the central repository).
const pages = { overview: '/' } as const;

// Main menu (LNB) items, in display order.
const nav: NavItem[] = [{ to: pages.overview, label: 'Overview', icon: HomeIcon }];

const queryClient = new QueryClient();

function Overview() {
  const health = useHealth();
  return (
    <section aria-labelledby="overview-title" className="flex flex-col gap-2">
      <h1 id="overview-title">Overview</h1>
      <p className="text-body text-muted-foreground">
        A personal service for practicing investment decisions with mock trades, daily picks, news
        and return comparison, with Kakao alerts. There is one user (me); sign-in is the shared
        owner-only sign-in. Moved out of money-ledger (#1226).
      </p>
      <p role="status" className="text-caption">
        {healthText(health)}
      </p>
    </section>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SignInGate>
          <AppShell appName="Mock Trading" nav={nav} actions={<AccountActions />}>
            <Routes>
              <Route path={pages.overview} element={<Overview />} />
            </Routes>
          </AppShell>
        </SignInGate>
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
