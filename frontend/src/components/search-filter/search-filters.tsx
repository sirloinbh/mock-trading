// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import * as React from 'react';

import { cn } from '../../lib/utils';
import { ToggleChips } from '../toggle-chips/toggle-chips';
import { Button } from '../ui/button';
import { FilterChip } from './filter-chip';

// The filters of a list as chips (Atlas: search-filters): one group of toggle chips per filter, and under them a row
// of the filters that are on, each removable, with "Clear all". The page owns the values (`value` per group) and
// filters its own rows. The active row is a named list that is not drawn when nothing is on. Show the result count
// (ListToolbar has one) and, when no row is left, NoFilterResults.
type SearchFilterOption = { value: string; label: string };

type SearchFilterGroup = {
  id: string;
  /** The name of the group: "Category". */
  label: string;
  options: SearchFilterOption[];
  value: string[];
};

function SearchFilters({
  groups,
  onChange,
  onClearAll,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onChange'> & {
  groups: SearchFilterGroup[];
  onChange: (groupId: string, value: string[]) => void;
  onClearAll: () => void;
}) {
  const baseId = React.useId();
  const active = groups.flatMap((group) =>
    group.value.map((value) => ({
      group,
      value,
      text: group.options.find((option) => option.value === value)?.label ?? value,
    })),
  );
  return (
    <div data-slot="search-filters" className={cn('grid gap-3', className)} {...props}>
      {groups.map((group) => (
        <div
          key={group.id}
          role="group"
          aria-labelledby={`${baseId}-${group.id}`}
          className="grid gap-2"
        >
          <p id={`${baseId}-${group.id}`} className="text-body-sm font-medium">
            {group.label}
          </p>
          <ToggleChips
            type="multiple"
            options={group.options}
            value={group.value}
            onValueChange={(value) => onChange(group.id, value)}
          />
        </div>
      ))}
      {active.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <ul aria-label="Active filters" className="flex flex-wrap gap-2">
            {active.map(({ group, value, text }) => (
              <li key={`${group.id}:${value}`}>
                <FilterChip
                  label={group.label}
                  value={text}
                  onRemove={() =>
                    onChange(
                      group.id,
                      group.value.filter((v) => v !== value),
                    )
                  }
                />
              </li>
            ))}
          </ul>
          <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
            Clear all
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export { type SearchFilterGroup, type SearchFilterOption, SearchFilters };
