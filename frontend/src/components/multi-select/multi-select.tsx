// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { useEffect, useId, useRef, useState } from 'react';

import { ConfirmIcon } from '../../lib/icons';
import { useScrollActiveOption } from '../../lib/use-scroll-active-option';
import { cn } from '../../lib/utils';
import { looseText } from '../ui/combobox-filter';
import { Input } from '../ui/input';
import { TagChip } from './tag-chip';
import { useChipFocus } from './use-chip-focus';

// Several choices from a fixed list (Atlas: multi-select). The chosen values show as removable chips; the field filters
// the list, and picking an option toggles it and keeps the list open so you can pick more. It follows the WAI-ARIA
// list-box pattern like `Combobox`: ↓/↑ move, Enter toggles the highlighted option, Esc closes,
// Backspace in the empty field removes the last chip. Only listed values can be chosen; for free text use `TagInput`.
// For 2 to 5 choices use `ToggleChips` instead, which needs no list.
function MultiSelect({
  value,
  onValueChange,
  options,
  listLabel,
  emptyMessage = 'No matches',
  placeholder,
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  options: readonly string[];
  /** Accessible name of the list; it must not contain the field's own label. */
  listLabel: string;
  emptyMessage?: string | undefined;
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  className?: string | undefined;
  'aria-label'?: string | undefined;
}) {
  const generated = useId();
  const base = id ?? generated;
  const listId = `${base}-listbox`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const chips = useChipFocus(value, input);

  const typed = looseText(query);
  const shown = options.filter((option) => looseText(option).includes(typed));
  const activeIndex = Math.min(active, shown.length - 1);
  const optionId = (i: number) => `${listId}-${i}`;
  const activeId = open && shown.length > 0 ? optionId(activeIndex) : undefined;
  const scrollToActive = useScrollActiveOption(activeId);
  const toggle = (option: string) =>
    onValueChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  // Esc closes the open list before a dialog around the field sees the key.
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.activeElement !== input.current) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', close, { capture: true });
    return () => window.removeEventListener('keydown', close, { capture: true });
  }, [open]);

  return (
    <div data-slot="multi-select" className={cn('flex flex-col gap-2', className)}>
      {value.length > 0 ? (
        <ul ref={chips.list} aria-label="Selected" className="flex flex-wrap gap-2">
          {value.map((item, i) => (
            <TagChip
              key={item}
              label={item}
              disabled={disabled}
              onRemove={() => {
                chips.removing(i);
                toggle(item);
              }}
            />
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <Input
          ref={input}
          id={id}
          aria-label={ariaLabel}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open && shown.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeId}
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(0);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (!shown.length) return;
              scrollToActive();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive(open ? (activeIndex + step + shown.length) % shown.length : activeIndex);
              setOpen(true);
            } else if (event.key === 'Enter' && open && shown.length > 0) {
              // Toggling an option must not submit the form.
              event.preventDefault();
              const option = shown[activeIndex];
              if (option !== undefined) toggle(option);
            } else if (
              // A held key clears the text and stops there.
              event.key === 'Backspace' &&
              !event.repeat &&
              query === '' &&
              value.length > 0
            ) {
              onValueChange(value.slice(0, -1));
            }
          }}
        />
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-label={listLabel}
          hidden={!open || shown.length === 0}
          data-slot="multi-select-list"
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-[var(--z-popover)] mt-1 max-h-72 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {open &&
            shown.map((option, i) => {
              const selected = value.includes(option);
              return (
                // Keys stay on the field (aria-activedescendant), as in the APG list-box pattern.
                // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events
                <li
                  key={option}
                  id={optionId(i)}
                  role="option"
                  aria-selected={selected}
                  data-slot="multi-select-option"
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-2 text-body-sm pointer-coarse:min-h-12',
                    i === activeIndex && 'bg-accent text-accent-foreground',
                  )}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => toggle(option)}
                >
                  {option}
                  {selected ? <ConfirmIcon className="size-4" aria-hidden /> : null}
                </li>
              );
            })}
        </ul>
        <p
          role="status"
          className={cn(
            open && query !== '' && shown.length === 0
              ? 'absolute inset-x-0 top-full z-[var(--z-popover)] mt-1 rounded-md border bg-popover px-3 py-2 text-body-sm text-muted-foreground shadow-md'
              : 'sr-only',
          )}
        >
          {open && query !== '' && shown.length === 0 ? emptyMessage : null}
        </p>
      </div>
    </div>
  );
}

export { MultiSelect };
