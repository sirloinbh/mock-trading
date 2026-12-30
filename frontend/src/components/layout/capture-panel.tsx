// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { useId } from 'react';

import { type CaptureProposal, nameText, valueLines } from '../../lib/ai-capture';
import type { useCapture } from '../../lib/use-capture';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

// Quick capture inside the AI shell (#1313): one sentence becomes records in the apps after one confirmation.
// Step 1 asks shared-ai what the sentence would record (nothing runs); step 2 lists the proposals, each can be left
// out, and only the approved ones run. The panel then lists what each one did.
// The state lives in AiShell (`useCapture`), not here: the panel unmounts when it closes (#363).

/** "Workout memo: Add workout". */
const proposalName = (proposal: CaptureProposal) => `${nameText(proposal.app)}: ${nameText(proposal.tool)}`;

function CapturePanel({ capture }: { capture: ReturnType<typeof useCapture> }) {
  const inputId = useId();
  const { text, setText, proposed, skipped, toggle, results, message, busy, ask, confirm, cancel } = capture;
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
                    disabled={busy}
                    onCheckedChange={(checked) => toggle(proposal.id, checked === true)}
                  />
                  <Label htmlFor={id} className="flex min-w-0 flex-col items-start gap-1 font-normal">
                    <span className="font-medium">{proposalName(proposal)}</span>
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
            <Button type="button" variant="outline" aria-disabled={busy} onClick={cancel}>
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
              {!result.ok && result.proposal ? (
                <span className="block break-words text-muted-foreground">
                  {[proposalName(result.proposal), ...valueLines(result.proposal.input)].join(' · ')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export { CapturePanel };
