// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import * as React from 'react';

import { cn } from '../../lib/utils';
import { NativeSelect } from '../ui/native-select';

// How a list is ordered (Atlas: search-sort): a labelled select with the sort options ("Newest first", "Amount, high
// to low"). The native select gives phones their own picker. Name each option by what the owner sees, not by the field,
// and keep a default first. The page sorts its own rows when `onChange` fires.
type SearchSortOption = { value: string; label: string };

function SearchSort({
  options,
  value,
  onChange,
  label = 'Sort by',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onChange'> & {
  options: SearchSortOption[];
  value: string;
  onChange: (value: string) => void;
  label?: string | undefined;
}) {
  const id = React.useId();
  return (
    <div data-slot="search-sort" className={cn('grid gap-2 sm:w-52', className)} {...props}>
      <label htmlFor={id} className="text-body-sm font-medium">
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

export { SearchSort, type SearchSortOption };
