// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useState } from 'react';

import {
  type CaptureProposal,
  type CaptureResult,
  confirmCapture,
  proposeCapture,
  type Proposed,
} from './ai-capture';
import { ChatError } from './ai-chat';
import { errorText } from './use-notice';

/** What to show for a failed request, with the consent page when that is the reason (#399). */
const failure = (cause: unknown) => ({
  kind: 'error' as const,
  text: errorText(cause),
  consentUrl: cause instanceof ChatError ? cause.consentUrl : undefined,
});

/** A result with the proposal it came from, so a failed one can still show its values. */
type Recorded = CaptureResult & { proposal: CaptureProposal | undefined };

/**
 * The state of quick capture: the sentence, the proposals, and what a confirm did. AiShell holds it, as it holds
 * `useAiChat`, so closing the panel loses nothing. A confirm writes records: its result has to be there when the person
 * comes back, or they enter the same thing again (#363).
 */
export function useCapture(origin: string) {
  const [text, setText] = useState('');
  const [proposed, setProposed] = useState<Proposed | undefined>(undefined);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  // The sentence the proposals came from: the input is cleared only while it still holds it.
  const [submitted, setSubmitted] = useState('');
  const [results, setResults] = useState<Recorded[] | undefined>(undefined);
  const [message, setMessage] = useState<
    { kind: 'status' | 'error'; text: string; consentUrl?: string | undefined } | undefined
  >(undefined);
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
      if (answer.proposals.length === 0)
        setMessage({
          kind: 'status',
          text: answer.note || 'Nothing to record from that sentence.',
        });
      else {
        setSubmitted(sentence);
        setProposed(answer);
      }
    } catch (cause) {
      setMessage(failure(cause));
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
      const allOk = answer.results.every((r) => r.ok);
      setResults(
        answer.results.map((result) => ({
          ...result,
          proposal: proposed.proposals.find((p) => p.id === result.id),
        })),
      );
      setProposed(undefined);
      // Text typed while the records were written is kept, and so is a sentence that was not fully recorded.
      if (allOk) setText((current) => (current.trim() === submitted ? '' : current));
      setMessage({
        kind: 'status',
        text: allOk
          ? 'Recorded.'
          : 'Some records could not be created. Record only the failed ones again.',
      });
    } catch (cause) {
      setMessage(failure(cause));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string, include: boolean) =>
    setSkipped((previous) => {
      const next = new Set(previous);
      if (include) next.delete(id);
      else next.add(id);
      return next;
    });

  // Once the request is sent the records are being created, so there is nothing left to cancel.
  const cancel = () => {
    if (!busy) reset();
  };

  return { text, setText, proposed, skipped, toggle, results, message, busy, ask, confirm, cancel };
}
