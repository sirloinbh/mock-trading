// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-assist/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Questions the owner can ask with one press (Atlas: suggested-prompts). Pick them for the current page, three or four
// at most. Pressing one calls \`onSelect\` with its text; the screen decides whether to send it at once or to fill the
// prompt box. The group is named so a screen reader says what the buttons are.
function SuggestedPrompts({
  prompts,
  onSelect,
  label = 'Suggested questions',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onSelect'> & {
  prompts: string[];
  onSelect: (prompt: string) => void;
  label?: string | undefined;
}) {
  return (
    <div
      data-slot="suggested-prompts"
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap gap-2', className)}
      {...props}
    >
      {prompts.map((prompt) => (
        <button
          key={prompt}
          type="button"
          onClick={() => onSelect(prompt)}
          className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-input bg-background px-4 text-left text-body-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}

export { SuggestedPrompts };
