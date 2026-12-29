import { QueryClientProvider } from '@tanstack/react-query';
import { TrendingUp } from 'lucide-react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { AppShell, type NavItem } from './components/layout/app-shell';
import { Toaster } from './components/ui/sonner';
import { DashboardPage } from './dashboard';
import { FirstRunGuide } from './first-run-guide';
import { useHealth } from './health';
import { HomeIcon, SettingsIcon } from './lib/icons';
import { createQueryClient } from './lib/query';
import { MockTradingPage } from './mock-trading';
import { PageArrival } from './page-arrival';
import { SettingsPage } from './settings';
import { AccountActions, SignInGate } from './sign-in';

// Every page URL lives here (docs/directory-rules.md in the central repository).
const pages = { overview: '/', mockTrading: '/mock-trading', settings: '/settings' } as const;

// Main menu (LNB) items, in display order.
const nav: NavItem[] = [
  { to: pages.overview, label: 'Overview', icon: HomeIcon },
  { to: pages.mockTrading, label: 'Mock trading', icon: TrendingUp },
  { to: pages.settings, label: 'Settings', icon: SettingsIcon },
];

const appName = 'Mock Trading';
const titles = new Map(nav.map(({ to, label }) => [to, label]));

const queryClient = createQueryClient();

export function App() {
  const health = useHealth();
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SignInGate>
          <FirstRunGuide>
            <AppShell
              appName={appName}
              nav={nav}
              navigation="adaptive"
              actions={<AccountActions />}
            >
              <PageArrival appName={appName} titles={titles} />
              <Routes>
                <Route path={pages.overview} element={<DashboardPage health={health} />} />
                <Route path={pages.mockTrading} element={<MockTradingPage health={health} />} />
                <Route path={pages.settings} element={<SettingsPage health={health} />} />
              </Routes>
            </AppShell>
          </FirstRunGuide>
        </SignInGate>
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
