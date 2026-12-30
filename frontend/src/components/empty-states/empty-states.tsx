// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/empty-states/
import type { ReactNode } from 'react';

import { EmptyIcon, FilterIcon, SearchIcon } from '../../lib/icons';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';

// The empty screens that follow a person's own action (UI Pattern Atlas: No Results, No Filter Results, Emptied State, #140). The first empty
// state of a list stays `EmptyState`. Each one names what happened and offers one next step; none carries explanatory text (docs/guidelines.md,
// "Screen text rule"). They are announced politely (`role="status"`) because they appear while the person is typing, filtering or deleting.

type Common = { headingLevel?: 'h2' | 'h3' | 'h4'; className?: string | undefined };

const MAX_QUERY = 40;
const shorten = (query: string) =>
  query.length > MAX_QUERY ? `${query.slice(0, MAX_QUERY).trimEnd()}…` : query;

/** A search that found nothing. Names the search words and offers to clear them. */
function NoResults({
  query,
  onClear,
  clearLabel = 'Clear search',
  ...common
}: Common & {
  /** The words searched for. Long ones are cut to 40 characters in the title. */
  query?: string | undefined;
  /** Leave out when there is nothing to clear. */
  onClear?: (() => void) | undefined;
  clearLabel?: ReactNode | undefined;
}) {
  const words = query?.trim();
  return (
    <EmptyState
      data-pattern="no-results"
      role="status"
      icon={<SearchIcon />}
      title={words ? `No results for “${shorten(words)}”` : 'No results'}
      action={
        onClear && (
          <Button type="button" variant="outline" onClick={onClear}>
            {clearLabel}
          </Button>
        )
      }
      {...common}
    />
  );
}

/** Filters that match nothing. Says what is empty (`subject`) and offers to reset the filters. */
function NoFilterResults({
  subject = 'entries',
  onReset,
  resetLabel = 'Reset filters',
  ...common
}: Common & {
  /** What the list holds, in the plural: "entries", "workouts". */
  subject?: string | undefined;
  /** Leave out when the filters cannot be reset from here. */
  onReset?: (() => void) | undefined;
  resetLabel?: ReactNode | undefined;
}) {
  return (
    <EmptyState
      data-pattern="no-filter-results"
      role="status"
      icon={<FilterIcon />}
      title={`No ${subject} match these filters`}
      action={
        onReset && (
          <Button type="button" variant="outline" onClick={onReset}>
            {resetLabel}
          </Button>
        )
      }
      {...common}
    />
  );
}

/** A list the person just emptied (deleted or cleared the last item). Offers to undo it. */
function EmptiedState({
  subject = 'entries',
  onUndo,
  undoLabel = 'Undo',
  ...common
}: Common & {
  /** What was removed, in the plural: "entries", "workouts". */
  subject?: string | undefined;
  /** The one-step way back. Leave out when the removal cannot be undone. */
  onUndo?: (() => void) | undefined;
  undoLabel?: ReactNode | undefined;
}) {
  return (
    <EmptyState
      data-pattern="emptied-state"
      role="status"
      icon={<EmptyIcon />}
      title={`All ${subject} removed`}
      action={
        onUndo && (
          <Button type="button" variant="outline" onClick={onUndo}>
            {undoLabel}
          </Button>
        )
      }
      {...common}
    />
  );
}

export { EmptiedState, NoFilterResults, NoResults };
