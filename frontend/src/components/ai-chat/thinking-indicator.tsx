// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-chat/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Shows that the assistant has the message and has not started to answer (Atlas: thinking-indicator). It is a status
// region with visible words, so the state is not colour or motion only. Three dots pulse; with reduced motion they
// stay still. Remove it as soon as the first text arrives (StreamingText takes over).
function ThinkingIndicator({
  label = 'Thinking',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & { label?: string }) {
  return (
    <div
      data-slot="thinking-indicator"
      role="status"
      className={cn('inline-flex items-center gap-2 text-body-sm text-muted-foreground', className)}
      {...props}
    >
      <span aria-hidden className="inline-flex gap-1">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="size-1.5 rounded-full bg-current motion-safe:animate-pulse"
            style={{ animationDelay: `${dot * 200}ms` }}
          />
        ))}
      </span>
      <span>{label}</span>
    </div>
  );
}

export { ThinkingIndicator };
