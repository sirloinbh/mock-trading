// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import * as React from 'react';

import { plural } from '../../lib/format';
import { cn } from '../../lib/utils';

// The scopes of one search result list (Atlas: search-scope-tabs): "All 12", "Pages 4", "Content 8". Choosing a scope
// filters the results the page already has, so it is a tablist, not navigation (use NavTabs for routes). Each tab
// shows its count; the polite status under the row says what the chosen scope found, so a screen reader hears the
// result of a change. Arrow keys, Home and End move between the tabs and choose the one they land on. Give the result
// list `id={panelId}` and `role="tabpanel"`, so each tab names what it controls.
type SearchScope = { value: string; label: string; count?: number | undefined };

function SearchScopeTabs({
  scopes,
  value,
  onChange,
  label = 'Search scope',
  noun = 'result',
  panelId,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onChange'> & {
  scopes: SearchScope[];
  value: string;
  onChange: (value: string) => void;
  /** The accessible name of the tab list. */
  label?: string | undefined;
  /** The word counted in the status line ("4 results"); pass `noun` for another thing. */
  noun?: string | undefined;
  /** The id of the element that shows the chosen scope's results (its `role` is `tabpanel`). */
  panelId?: string | undefined;
}) {
  const tabs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = React.useId();
  const current = scopes.find((scope) => scope.value === value) ?? scopes[0];

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const index = scopes.findIndex((scope) => scope.value === current?.value);
    const last = scopes.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % scopes.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + scopes.length) % scopes.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : -1;
    const target = scopes[next];
    if (!target) return;
    event.preventDefault();
    onChange(target.value);
    tabs.current[next]?.focus();
  }

  return (
    <div data-slot="search-scope-tabs" className={cn('grid gap-1', className)} {...props}>
      {/* eslint-disable-next-line jsx-a11y-x/interactive-supports-focus -- the focus sits on the tabs inside (roving tabindex); the list only routes arrow keys */}
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex max-w-full gap-1 overflow-x-auto border-b border-border"
      >
        {scopes.map((scope, index) => {
          const selected = scope.value === current?.value;
          return (
            <button
              key={scope.value}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              id={`${baseId}-${scope.value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(scope.value)}
              className={cn(
                '-mb-px inline-flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 text-body-sm font-medium whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12',
                selected
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {scope.label}
              {scope.count === undefined ? null : (
                <span
                  className="rounded-full bg-muted px-2 text-caption text-foreground tabular-nums"
                  aria-hidden
                >
                  {scope.count}
                </span>
              )}
              {scope.count === undefined ? null : (
                <span className="sr-only">{plural(scope.count, noun)}</span>
              )}
            </button>
          );
        })}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {current?.count === undefined ? '' : `${current.label}: ${plural(current.count, noun)}`}
      </p>
    </div>
  );
}

export { type SearchScope, SearchScopeTabs };
