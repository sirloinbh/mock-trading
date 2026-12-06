// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { useId, useState } from 'react';

import { type CaptureResult, confirmCapture, nameText, proposeCapture, type Proposed, valueLines } from '../../lib/ai-capture';
import { errorText } from '../../lib/use-notice';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

// Quick capture inside the AI shell (#1313): one sentence becomes records in the apps after one confirmation.
// Step 1 asks shared-ai what the sentence would record (nothing runs); step 2 lists the proposals, each can be left
// out, and only the approved ones run. The panel then lists what each one did.

function CapturePanel({ origin }: { origin: string }) {
  const inputId = useId();
  const [text, setText] = useState('');
  const [proposed, setProposed] = useState<Proposed | undefined>(undefined);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [results, setResults] = useState<CaptureResult[] | undefined>(undefined);
  const [message, setMessage] = useState<{ kind: 'status' | 'error'; text: string } | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setProposed(undefined);
    setSkipped(new Set());
    setResults(undefined);
    setMessage(undefined);
  };

  const ask = async () => {
    const sentence = text.trim();
    if (!sentence || busy) return;
    setBusy(true);
    reset();
    try {
      const answer = await proposeCapture(origin, sentence);
      if (answer.proposals.length === 0) setMessage({ kind: 'status', text: answer.note || 'Nothing to record from that sentence.' });
      else setProposed(answer);
    } catch (cause) {
      setMessage({ kind: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!proposed || busy) return;
    const approve = proposed.proposals.filter((p) => !skipped.has(p.id)).map((p) => p.id);
    if (approve.length === 0) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const answer = await confirmCapture(origin, proposed.captureId, approve);
      setResults(answer.results);
      setProposed(undefined);
      setText('');
      setMessage({
        kind: 'status',
        text: answer.results.every((r) => r.ok) ? 'Recorded.' : 'Some records could not be created. See the list.',
      });
    } catch (cause) {
      setMessage({ kind: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  };

  const approved = proposed ? proposed.proposals.length - skipped.size : 0;

  return (
    <div data-slot="ai-capture" className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <Label htmlFor={inputId}>What did you do?</Label>
        <Input
          id={inputId}
          value={text}
          maxLength={500}
          placeholder="bench 60kg 5x5, or lunch kimchi stew 9000 won"
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" aria-disabled={busy || !text.trim()} className="self-start">
          {busy && !proposed ? 'Reading…' : 'Review'}
        </Button>
      </form>
      {message ? (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={message.kind === 'error' ? 'text-body-sm text-destructive' : 'text-body-sm text-muted-foreground'}
        >
          {message.text}
        </p>
      ) : null}
      {proposed ? (
        <section aria-label="Records to create" className="flex flex-col gap-3">
          <p className="text-body-sm text-muted-foreground">
            {proposed.note || 'These records would be created. Nothing is saved until you confirm.'}
          </p>
          <ul className="flex flex-col gap-2">
            {proposed.proposals.map((proposal) => {
              const id = `${inputId}-${proposal.id}`;
              return (
                <li key={proposal.id} className="flex items-start gap-3 rounded-md border border-border p-3">
                  <Checkbox
                    id={id}
                    checked={!skipped.has(proposal.id)}
                    onCheckedChange={(checked) =>
                      setSkipped((previous) => {
                        const next = new Set(previous);
                        if (checked === true) next.delete(proposal.id);
                        else next.add(proposal.id);
                        return next;
                      })
                    }
                  />
                  <Label htmlFor={id} className="flex min-w-0 flex-col items-start gap-1 font-normal">
                    <span className="font-medium">
                      {nameText(proposal.app)}: {nameText(proposal.tool)}
                    </span>
                    <span className="text-body-sm break-words text-muted-foreground">{valueLines(proposal.input).join(' · ')}</span>
                  </Label>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" aria-disabled={busy || approved === 0} onClick={() => void confirm()}>
              {busy ? 'Recording…' : `Record ${approved} ${approved === 1 ? 'item' : 'items'}`}
            </Button>
            <Button type="button" variant="outline" onClick={reset}>
              Cancel
            </Button>
          </div>
        </section>
      ) : null}
      {results ? (
        <ul aria-label="What was recorded" className="flex flex-col gap-1 text-body-sm">
          {results.map((result) => (
            <li key={result.id} className={result.ok ? 'text-foreground' : 'text-destructive'}>
              {result.ok ? 'Done: ' : 'Failed: '}
              {result.summary}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export { CapturePanel };
