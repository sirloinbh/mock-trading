// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-chat/
import * as React from 'react';

import { cn } from '../../lib/utils';
import { StreamingText } from './streaming-text';
import { ThinkingIndicator } from './thinking-indicator';

// The message list of a chat (Atlas: chat-interface): the owner's messages on the right, the assistant's on the left,
// each with a visible sender name so the difference is not only position or colour. The list is a named log that
// announces new messages politely. It follows the newest text unless the reader scrolled up. `status` shows the
// ThinkingIndicator (`thinking`) or a caret on the last assistant message (`streaming`). Put a PromptInput under it.
type ChatMessage = {
  id: string | number;
  role: 'user' | 'assistant';
  /** Plain text. Use `content` for anything richer. */
  text?: string | undefined;
  /** Rich content shown instead of `text`, for example tool steps. */
  content?: React.ReactNode | undefined;
  /** Extra content under the message: feedback buttons, steps. */
  footer?: React.ReactNode | undefined;
};

type ChatStatus = 'idle' | 'thinking' | 'streaming';

type ChatInterfaceProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  messages: ChatMessage[];
  status?: ChatStatus | undefined;
  /** Shown when there are no messages: a short hint or suggested prompts. */
  empty?: React.ReactNode | undefined;
  label?: string | undefined;
  userName?: string | undefined;
  assistantName?: string | undefined;
};

function ChatInterface({
  messages,
  status = 'idle',
  empty,
  label = 'Conversation',
  userName = 'You',
  assistantName = 'Assistant',
  className,
  ...props
}: ChatInterfaceProps) {
  const log = React.useRef<HTMLDivElement>(null);
  const following = React.useRef(true);
  React.useEffect(() => {
    const el = log.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [messages, status]);
  const last = messages.length - 1;
  return (
    <div
      ref={log}
      data-slot="chat-interface"
      role="log"
      aria-live="polite"
      aria-label={label}
      onScroll={(event) => {
        const el = event.currentTarget;
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
      }}
      className={cn('flex flex-col gap-4 overflow-y-auto', className)}
      {...props}
    >
      {/* A text hint gets its own element: page translation replaces bare text, and React cannot remove it then (#340). */}
      {messages.length === 0 ? typeof empty === 'string' ? <p>{empty}</p> : empty : null}
      {messages.map((message, index) => {
        const mine = message.role === 'user';
        return (
          <div
            key={message.id}
            data-slot="chat-message"
            data-role={message.role}
            className={cn('grid max-w-[85%] gap-1', mine ? 'self-end' : 'self-start')}
          >
            <p className={cn('text-caption text-muted-foreground', mine && 'text-right')}>
              {mine ? userName : assistantName}
            </p>
            <div
              className={cn(
                'rounded-lg px-3 py-2',
                mine ? 'bg-primary text-primary-foreground' : 'border bg-muted/40',
              )}
            >
              {message.content ?? (
                <StreamingText
                  text={message.text ?? ''}
                  className={mine ? 'text-primary-foreground!' : undefined}
                  streaming={status === 'streaming' && !mine && index === last}
                />
              )}
            </div>
            {message.footer}
          </div>
        );
      })}
      {status === 'thinking' ? <ThinkingIndicator className="self-start" /> : null}
    </div>
  );
}

export { ChatInterface, type ChatMessage, type ChatStatus };
