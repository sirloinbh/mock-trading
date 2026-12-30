// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { createContext, useContext, useEffect } from 'react';

// The browser tab title of the current page (#323): "<page> · <app name>", so tabs, history and screen readers name the page.
// A page calls `usePageTitle("Entries")`. `AppShell` sets the title from the current menu item's label when the page sets none
// (rank 0), so every app gets titles without code; a page title (rank 1) wins whichever effect ran first. When the last title goes
// away (the page unmounts), the tab shows the app name again.

type Entry = { title: string | undefined; appName: string | undefined; rank: number };

const entries = new Map<symbol, Entry>();
let original: string | undefined;

/** The app name for `usePageTitle`; `AppShell` provides it. Without it the title is just the page title. */
export const AppNameContext = createContext<string | undefined>(undefined);

/** "<title> · <app name>"; the app name alone when there is no title. */
export function formatPageTitle(title: string | undefined, appName: string | undefined): string {
  const page = title?.trim();
  if (page && appName) return `${page} · ${appName}`;
  return page || appName || '';
}

function apply(leaving?: Entry) {
  if (typeof document === 'undefined') return;
  let best: Entry | undefined;
  for (const entry of entries.values()) {
    if (!best || entry.rank >= best.rank) best = entry;
  }
  if (best) {
    original ??= document.title;
    document.title = formatPageTitle(best.title, best.appName);
    return;
  }
  // The last title is gone: show the app name again (or the title the page had before any entry).
  document.title = leaving?.appName ?? original ?? document.title;
  original = undefined;
}

/** Registers a title at a rank while mounted; the highest rank (the latest among equals) shows. `AppShell` uses rank 0. */
export function useTitleEntry(
  title: string | undefined,
  appName: string | undefined,
  rank: number,
): void {
  useEffect(() => {
    // Nothing to show (no title and no app name): leave the tab title alone.
    if (!title?.trim() && !appName) return;
    const id = Symbol('page-title');
    const entry = { title, appName, rank };
    entries.set(id, entry);
    apply();
    return () => {
      entries.delete(id);
      apply(entry);
    };
  }, [title, appName, rank]);
}

/** Sets the tab title to "<title> · <app name>" while the page is mounted. It beats the menu label `AppShell` sets. */
export function usePageTitle(title: string | undefined): void {
  useTitleEntry(title, useContext(AppNameContext), 1);
}
