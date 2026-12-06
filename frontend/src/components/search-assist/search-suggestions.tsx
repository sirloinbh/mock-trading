// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import type * as React from 'react';

import { SearchIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { moveFocus } from './roving-list';
import { SearchTermHighlight } from './search-term-highlight';

// Suggestions under a search field while the owner types (Atlas: search-suggestions). Each row shows the matched
// words in bold and calls `onSelect` with the suggestion. Down and Up move between rows, Home and End jump. The list
// is named; with no suggestion `emptyMessage` shows (or nothing without it). Put it right under the field and keep it
// to eight rows or fewer.
function SearchSuggestions({
  query,
  suggestions,
  onSelect,
  label = 'Search suggestions',
  emptyMessage,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onSelect'> & {
  query: string;
  suggestions: string[];
  onSelect: (suggestion: string) => void;
  label?: string | undefined;
  emptyMessage?: React.ReactNode | undefined;
}) {
  if (suggestions.length === 0) {
    return emptyMessage ? (
      <p data-slot="search-suggestions-empty" className="text-body-sm text-muted-foreground">
        {emptyMessage}
      </p>
    ) : null;
  }
  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- arrow keys bubble up from the native buttons inside; each button is focusable and clickable
    <div
      data-slot="search-suggestions"
      className={className}
      onKeyDown={(event) => moveFocus(event, 'button')}
      {...props}
    >
      <ul aria-label={label} className="grid">
        {suggestions.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              onClick={() => onSelect(suggestion)}
              className={cn(
                'flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-body-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12',
              )}
            >
              <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <SearchTermHighlight text={suggestion} query={query} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { SearchSuggestions };
