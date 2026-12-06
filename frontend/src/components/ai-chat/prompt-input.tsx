// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-chat/
import * as React from 'react';

import { SendIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';

// The multi-line message box of a chat (Atlas: prompt-input). Enter sends and Shift+Enter adds a line; while an input
// method is composing text (Korean, Japanese, Chinese) Enter only confirms the text. An empty message is not sent.
// While the assistant answers, pass `busy` and `onStop`: the send button becomes a Stop button. It works controlled
// (`value` and `onValueChange`) and uncontrolled. Give the field a name with `label`.
type PromptInputProps = Omit<React.ComponentProps<'form'>, 'onSubmit' | 'children'> & {
  onSubmit: (text: string) => void;
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  label?: string | undefined;
  placeholder?: string | undefined;
  rows?: number | undefined;
  busy?: boolean | undefined;
  onStop?: (() => void) | undefined;
  disabled?: boolean | undefined;
};

function PromptInput({
  onSubmit,
  value,
  onValueChange,
  label = 'Message',
  placeholder = 'Ask the assistant',
  rows = 2,
  busy = false,
  onStop,
  disabled = false,
  className,
  ...props
}: PromptInputProps) {
  const [inner, setInner] = React.useState('');
  const text = value ?? inner;
  const set = (next: string) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const submit = () => {
    if (!text.trim() || busy || disabled) return;
    onSubmit(text);
    set('');
  };
  const stopping = busy && onStop;
  return (
    <form
      data-slot="prompt-input"
      className={cn('flex items-end gap-2', className)}
      onSubmit={(event) => {
        event.preventDefault();
        if (stopping) onStop();
        else submit();
      }}
      {...props}
    >
      <Textarea
        aria-label={label}
        value={text}
        rows={rows}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => set(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      {stopping ? (
        <Button type="submit" variant="outline">
          Stop
        </Button>
      ) : (
        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          aria-disabled={busy || disabled || !text.trim()}
        >
          <SendIcon aria-hidden />
        </Button>
      )}
    </form>
  );
}

export { PromptInput, type PromptInputProps };
