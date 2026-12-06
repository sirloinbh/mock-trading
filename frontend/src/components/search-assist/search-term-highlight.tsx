// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import * as React from 'react';

import { splitByTerms } from './search-term-match';

// Marks the words of a search query inside a result (Atlas: search-term-highlight). Every word of the query is matched
// anywhere in the text, ignoring case, and wrapped in <mark>, so a screen reader can find the matches and the
// highlight is not colour only (the mark is also bold). The text itself is never changed.
function SearchTermHighlight({
  text,
  query,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & { text: string; query: string }) {
  return (
    <span data-slot="search-term-highlight" className={className} {...props}>
      {splitByTerms(text, query).map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-sm bg-warning/30 font-semibold text-foreground">
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        ),
      )}
    </span>
  );
}

export { SearchTermHighlight };
