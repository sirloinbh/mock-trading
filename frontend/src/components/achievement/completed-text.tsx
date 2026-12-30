// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/achievement/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// The text of a task that is done, crossed out and muted (UI Pattern Atlas: completed-task-strikethrough). A line through the
// text is not reliably spoken, so a hidden "Done:" comes first for screen readers; an open task has no prefix and no line.
// Pair it with the task's checkbox: the checkbox is the control, this is how its label looks.
function CompletedText({
  done,
  className,
  children,
  ...props
}: React.ComponentProps<'span'> & { done: boolean }) {
  return (
    <span
      data-slot="completed-text"
      data-done={done}
      className={cn(done && 'text-muted-foreground line-through', className)}
      {...props}
    >
      {done ? <span className="sr-only">Done: </span> : null}
      {/* React inserts "Done:" before this element: page translation replaces bare text, so the text cannot be the anchor (#340). */}
      <span hidden />
      {children}
    </span>
  );
}

export { CompletedText };
