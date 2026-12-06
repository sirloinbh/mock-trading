import { useSyncExternalStore } from 'react';

// #41 The period of the return trend and of the benchmark comparison is one choice, kept in the address
// (`?period=3m`), so both cards follow it, a reload keeps it and a link shares it. One month is the default and
// is left out of the address.

export type Period = '1m' | '3m' | 'all';
export const periodOptions: { value: Period; label: string; months: number | null }[] = [
  { value: '1m', label: '1M', months: 1 },
  { value: '3m', label: '3M', months: 3 },
  { value: 'all', label: 'All', months: null },
];

const changed = 'mock-period-change';

const read = (): Period => {
  const value = new URLSearchParams(window.location.search).get('period');
  return value === '3m' || value === 'all' ? value : '1m';
};

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(changed, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(changed, onChange);
  };
}

export function usePeriod() {
  const period = useSyncExternalStore(subscribe, read, () => '1m' as const);
  const setPeriod = (next: Period) => {
    const url = new URL(window.location.href);
    if (next === '1m') url.searchParams.delete('period');
    else url.searchParams.set('period', next);
    window.history.replaceState(window.history.state as unknown, '', url);
    window.dispatchEvent(new Event(changed));
  };
  return [period, setPeriod] as const;
}
