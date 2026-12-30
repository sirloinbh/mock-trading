// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/command-palette/
import { useEffect, useId, useMemo, useState } from 'react';

import { SearchIcon } from '../../lib/icons';
import { useScrollActiveOption } from '../../lib/use-scroll-active-option';
import { cn } from '../../lib/utils';
import { matchesQuery } from '../search/search-match';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';

type Command = {
  id: string;
  label: string;
  /** Extra words that find the command, such as "export" for "Download backup". */
  keywords?: string[] | undefined;
  /** A heading to group commands under, such as "Go to" or "Actions". */
  group?: string | undefined;
  /** The keys to show beside the label, such as "G then D"; display only. */
  shortcut?: string | undefined;
  onSelect: () => void;
};

const MAX_SHOWN = 12;

// A keyboard-first list of what the app can do (Atlas: command-palette): jump to a screen, run an action. Open it with
// `usePaletteShortcut` or a button, type to filter, ↑/↓ to move, Enter to run, Esc to close. It is a dialog with a
// combobox and a list box (`aria-activedescendant`), so focus stays in the field and the result count is announced.
// The app passes its `commands`; each runs `onSelect` and the palette closes first. It does not search content; use
// `SearchDialog` for that. With no text typed it shows the first commands, so the palette doubles as a menu.
function CommandPalette({
  open,
  onOpenChange,
  commands,
  placeholder = 'Type a command',
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: readonly Command[];
  placeholder?: string | undefined;
  onCloseAutoFocus?: ((event: Event) => void) | undefined;
}) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const trimmed = query.trim();

  // A closed palette starts empty next time.
  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const shown = useMemo(
    () =>
      commands
        .filter(
          (command) =>
            trimmed === '' || matchesQuery(trimmed, command.label, ...(command.keywords ?? [])),
        )
        .slice(0, MAX_SHOWN),
    [commands, trimmed],
  );
  useEffect(() => setActive(0), [shown.length, trimmed]);

  const optionId = (index: number) => `${listId}-option-${index}`;
  const activeId = shown.length > 0 ? optionId(active) : undefined;
  const scrollToActive = useScrollActiveOption(activeId);
  const run = (command: Command) => {
    onOpenChange(false);
    command.onSelect();
  };

  const groups: { label: string; items: { command: Command; index: number }[] }[] = [];
  shown.forEach((command, index) => {
    const label = command.group ?? '';
    const group = groups.find((g) => g.label === label);
    if (group) group.items.push({ command, index });
    else groups.push({ label, items: [{ command, index }] });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        layout="full"
        className="sm:top-[20%] sm:translate-y-0"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Type to find a command, then press Enter to run it
        </DialogDescription>
        <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:ring-[3px] focus-within:ring-ring">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="text"
            role="combobox"
            aria-label="Command"
            aria-expanded={shown.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || shown.length === 0) return;
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                scrollToActive();
                setActive((i) => (i + 1) % shown.length);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                scrollToActive();
                setActive((i) => (i - 1 + shown.length) % shown.length);
              } else if (event.key === 'Enter') {
                event.preventDefault();
                const command = shown[active];
                if (command) run(command);
              }
            }}
            placeholder={placeholder}
            className="h-10 min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground pointer-coarse:h-12"
          />
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {shown.length === 0
            ? 'No commands'
            : shown.length === 1
              ? '1 command'
              : `${shown.length} commands`}
        </p>
        <div
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto"
        >
          {groups.map(({ label, items }) => (
            <div
              key={label}
              role="group"
              aria-label={label || 'Commands'}
              className="flex flex-col gap-1"
            >
              {label ? (
                <p aria-hidden className="px-2 text-caption font-medium text-muted-foreground">
                  {label}
                </p>
              ) : null}
              {items.map(({ command, index }) => (
                // Focus stays in the input and the arrows move the highlight (combobox pattern), so options take no key events.
                // eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/interactive-supports-focus -- aria-activedescendant pattern
                <div
                  key={command.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => run(command)}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-1 text-body-sm pointer-coarse:min-h-12',
                    index === active && 'bg-accent text-accent-foreground',
                  )}
                >
                  <span>{command.label}</span>
                  {command.shortcut ? (
                    <kbd className="shrink-0 rounded-sm border bg-background px-1 font-sans text-caption text-foreground">
                      {command.shortcut}
                    </kbd>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="px-2 text-body-sm text-muted-foreground">No commands match “{trimmed}”.</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export { type Command, CommandPalette };
