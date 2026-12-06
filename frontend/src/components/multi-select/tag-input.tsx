// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { useId, useState } from 'react';

import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { TagChip } from './tag-chip';

const sameTag = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Free-form tags (Atlas: tag-input): type a word and press Enter or comma to add it as a chip; Backspace in the empty
// field removes the last one; each chip has its own remove button. Blank and duplicate tags (ignoring case) are
// skipped. Pasted text with commas becomes several tags. Use `MultiSelect` when the choices come from a fixed list.
// Give it a name with `aria-label` or a `<label htmlFor={id}>`.
function TagInput({
  value,
  onValueChange,
  placeholder,
  maxTags = 20,
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  placeholder?: string | undefined;
  maxTags?: number | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  className?: string | undefined;
  'aria-label'?: string | undefined;
}) {
  const [draft, setDraft] = useState('');
  const generated = useId();
  const listId = `${id ?? generated}-tags`;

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
        <ul id={listId} aria-label="Tags" className="flex flex-wrap gap-2">
          {value.map((tag) => (
            <TagChip
              key={tag}
              label={tag}
              disabled={disabled}
              onRemove={() => onValueChange(value.filter((existing) => existing !== tag))}
            />
          ))}
        </ul>
      ) : null}
      <Input
        id={id}
        aria-label={ariaLabel}
        value={draft}
        disabled={disabled || value.length >= maxTags}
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
          } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
            onValueChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          if (draft.trim()) add(draft);
        }}
      />
    </div>
  );
}

export { TagInput };
