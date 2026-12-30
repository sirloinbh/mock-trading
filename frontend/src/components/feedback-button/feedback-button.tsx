// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/feedback-button/
import { useId, useState } from 'react';

import { Button } from '../ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/dialog';
import { Label } from '../ui/label';
import { SegmentedControl } from '../ui/segmented-control';
import { Spinner } from '../ui/spinner';
import { Textarea } from '../ui/textarea';

// A button that opens a small feedback form (#269): a category, a message and Send. It only collects the text and calls
// `onSend`; the app passes its own sender (project-standards `sendFeedback` from `features.feedback`). The message is 1 to
// 2000 characters like the server's rule, Send stays unavailable until it is valid, and the result is announced:
// "sent" in a status region, a failure in an alert with the form kept so the person can try again.

export type FeedbackCategory = 'bug' | 'idea' | 'other';

const FEEDBACK_MAX_LENGTH = 2000;

const CATEGORIES = [
  { value: 'bug', label: 'Bug' },
  { value: 'idea', label: 'Idea' },
  { value: 'other', label: 'Other' },
] as const;

function FeedbackButton({
  onSend,
  label = 'Send feedback',
  title = 'Send feedback',
  description = 'Tell us what went wrong or what would help. Do not include passwords or other private details.',
  className,
}: {
  onSend: (feedback: { category: FeedbackCategory; message: string }) => Promise<unknown> | void;
  /** Text on the button that opens the form. */
  label?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  className?: string | undefined;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const text = message.trim();
  const valid = text.length > 0 && message.length <= FEEDBACK_MAX_LENGTH;

  const change = (next: boolean) => {
    if (pending) return;
    setOpen(next);
    if (next) {
      setSent(false);
      setError(null);
    } else if (sent) {
      setMessage('');
    }
  };

  const send = async () => {
    if (pending || !valid) return;
    setPending(true);
    setError(null);
    try {
      await onSend({ category, message: text });
      setSent(true);
    } catch {
      setError('The feedback could not be sent. Try again in a moment.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className={className}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {sent ? (
          <>
            <p role="status" className="text-body-sm">
              Thank you. Your feedback was sent.
            </p>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button">Done</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <SegmentedControl
              label="Category"
              options={CATEGORIES}
              value={category}
              onValueChange={setCategory}
              disabled={pending}
            />
            <div className="grid gap-2">
              <Label htmlFor={`${id}-message`}>Your message</Label>
              <Textarea
                id={`${id}-message`}
                value={message}
                limit={FEEDBACK_MAX_LENGTH}
                disabled={pending}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>
            {error ? (
              <p role="alert" className="text-body-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" aria-disabled={pending || undefined}>
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                aria-disabled={!valid || pending || undefined}
                aria-busy={pending || undefined}
              >
                {pending ? <Spinner size="sm" label="Sending" /> : null}
                {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
                <span>Send</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { FeedbackButton };
