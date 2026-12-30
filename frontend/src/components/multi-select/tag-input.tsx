// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { useId, useRef, useState } from 'react';

import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { TagChip } from './tag-chip';
import { useChipFocus } from './use-chip-focus';

const sameTag = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Free-form tags (Atlas: tag-input): type a word and press Enter or comma to add it as a chip; Backspace in the empty
// field removes the last one; each chip has its own remove button. Blank and duplicate tags (ignoring case) are
// skipped. Pasted text with commas becomes several tags. Use `MultiSelect` when the choices come from a fixed list.
// At `maxTags` the field becomes read-only, so it keeps focus, and a status line says why.
// Give it a name with `aria-label` or a `<label htmlFor={id}>`.
function TagInput({
  value,
  onValueChange,
  placeholder,
  maxTags = 20,
  limitMessage = `Limit of ${maxTags} tags reached`,
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  placeholder?: string | undefined;
  maxTags?: number | undefined;
  /** Shown and announced when `maxTags` is reached. */
  limitMessage?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  className?: string | undefined;
  'aria-label'?: string | undefined;
}) {
  const [draft, setDraft] = useState('');
  const generated = useId();
  const listId = `${id ?? generated}-tags`;
  const field = useRef<HTMLInputElement>(null);
  const chips = useChipFocus(value, field);
  const full = value.length >= maxTags;

  const add = (text: string) => {
    const next = [...value];
    for (const part of text.split(',')) {
      const tag = part.trim();
      if (tag && next.length < maxTags && !next.some((existing) => sameTag(existing, tag)))
        next.push(tag);
    }
    if (next.length !== value.length) onValueChange(next);
    setDraft('');
  };

  return (
    <div data-slot="tag-input" className={cn('flex flex-col gap-2', className)}>
      {value.length > 0 ? (
        <ul ref={chips.list} id={listId} aria-label="Tags" className="flex flex-wrap gap-2">
          {value.map((tag, i) => (
            <TagChip
              key={tag}
              label={tag}
              disabled={disabled}
              onRemove={() => {
                chips.removing(i);
                onValueChange(value.filter((existing) => existing !== tag));
              }}
            />
          ))}
        </ul>
      ) : null}
      <Input
        ref={field}
        id={id}
        aria-label={ariaLabel}
        value={draft}
        disabled={disabled}
        readOnly={full}
        placeholder={placeholder}
        onChange={(event) => {
          const text = event.target.value;
          // A comma typed or pasted ends a tag.
          if (text.includes(',')) add(text);
          else setDraft(text);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') {
            // Enter adds a tag and must not submit the form around the field.
            event.preventDefault();
            add(draft);
          } else if (
            // A held key clears the text and stops there.
            event.key === 'Backspace' &&
            !event.repeat &&
            draft === '' &&
            value.length > 0
          ) {
            onValueChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          if (draft.trim()) add(draft);
        }}
      />
      <p role="status" className={full ? 'text-caption text-muted-foreground' : 'sr-only'}>
        {full ? limitMessage : null}
      </p>
    </div>
  );
}

export { TagInput };
