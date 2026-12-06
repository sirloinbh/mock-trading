// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import { useCallback, useState } from 'react';

// The recent searches of one search field, kept in localStorage under `storageKey` (use one key per app and field, for
// example "money-ledger:search"). Newest first, no duplicates (ignoring case), at most `limit` (default 8). Blank text
// is not saved. Storage that is blocked or full is ignored: the list then lives only until the page closes.
function read(key: string, limit: number): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string').slice(0, limit)
      : [];
  } catch {
    return [];
  }
}

function useRecentSearches(storageKey: string, limit = 8) {
  const [items, setItems] = useState(() => read(storageKey, limit));
  const save = useCallback(
    (next: string[]) => {
      setItems(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Blocked or full: keep the in-memory list.
      }
    },
    [storageKey],
  );
  const add = useCallback(
    (text: string) => {
      const value = text.trim();
      if (!value) return;
      save(
        [value, ...items.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(
          0,
          limit,
        ),
      );
    },
    [items, limit, save],
  );
  const remove = useCallback(
    (text: string) => save(items.filter((item) => item !== text)),
    [items, save],
  );
  const clear = useCallback(() => save([]), [save]);
  return { items, add, remove, clear };
}

export { useRecentSearches };
