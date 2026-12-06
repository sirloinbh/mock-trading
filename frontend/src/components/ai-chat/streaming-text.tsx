// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-chat/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Text that arrives in pieces (Atlas: streaming-text). Pass the whole text so far; while `streaming` is true a caret
// follows the last character and the element is marked aria-busy, so a screen reader waits for the end of the answer
// instead of reading every piece. Line breaks in the text are kept. The caret is decoration and does not blink with
// reduced motion.
function StreamingText({
  text,
  streaming = false,
  className,
  ...props
}: Omit<React.ComponentProps<'p'>, 'children'> & { text: string; streaming?: boolean }) {
  return (
    <p
      data-slot="streaming-text"
      data-streaming={streaming || undefined}
      aria-busy={streaming}
      className={cn('text-body-sm whitespace-pre-wrap', className)}
      {...props}
    >
      {text}
      {streaming ? (
        <span
          aria-hidden
          data-slot="streaming-caret"
          className="ml-1 inline-block h-[1em] w-0.5 translate-y-[0.15em] bg-current motion-safe:animate-pulse"
        />
      ) : null}
    </p>
  );
}

export { StreamingText };
