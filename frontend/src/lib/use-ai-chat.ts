// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type ChatContext,
  ChatError,
  type ChatEvent,
  confirmToolCall,
  streamChat,
  type ToolCallInfo,
} from './ai-chat';

// State of one AI shell conversation (#612): messages, tool calls and the confirmation step.

export type ToolCallStatus = 'waiting' | 'running' | 'done' | 'failed' | 'refused';

export type ToolCallView = ToolCallInfo & { status: ToolCallStatus; summary?: string | undefined };

export type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  calls: ToolCallView[];
};

/** Applies one stream event to the assistant message being built. */
function applyEvent(message: ChatMessage, event: ChatEvent): ChatMessage {
  switch (event.type) {
    case 'text':
      return { ...message, text: message.text + event.delta };
    case 'tool_call': {
      const { type: _type, ...info } = event;
      return {
        ...message,
        calls: [...message.calls, { ...info, status: info.readOnly ? 'running' : 'waiting' }],
      };
    }
    case 'tool_result':
      return {
        ...message,
        calls: message.calls.map((call) =>
          call.id === event.id
            ? {
                ...call,
                status: event.ok ? 'done' : call.status === 'refused' ? 'refused' : 'failed',
                summary: event.summary,
              }
            : call,
        ),
      };
    default:
      return message;
  }
}

export function useAiChat(origin: string, context: ChatContext) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set with an error that the person can clear by accepting the current terms (#399).
  const [consentUrl, setConsentUrl] = useState<string | undefined>(undefined);
  const [limit, setLimit] = useState<string | null>(null);
  const conversationId = useRef<string | undefined>(undefined);
  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => () => abort.current?.abort(), []);

  const fail = useCallback((caught: unknown) => {
    setError(caught instanceof ChatError ? caught.message : 'Something went wrong');
    setConsentUrl(caught instanceof ChatError ? caught.consentUrl : undefined);
  }, []);

  const updateLast = useCallback((fn: (message: ChatMessage) => ChatMessage) => {
    setMessages((all) => {
      const last = all[all.length - 1];
      return last === undefined ? all : [...all.slice(0, -1), fn(last)];
    });
  }, []);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setError(null);
      setConsentUrl(undefined);
      setLimit(null);
      setBusy(true);
      setMessages((all) => [
        ...all,
        { id: nextId.current++, role: 'user', text: message, calls: [] },
        { id: nextId.current++, role: 'assistant', text: '', calls: [] },
      ]);
      const controller = new AbortController();
      abort.current = controller;
      try {
        await streamChat({
          origin,
          conversationId: conversationId.current,
          message,
          context: contextRef.current,
          signal: controller.signal,
          onEvent: (event) => {
            // `start` comes first: a confirmation is answered while the stream is open, before `done`.
            if (event.type === 'start' || event.type === 'done') conversationId.current = event.conversationId;
            else if (event.type === 'limit') setLimit(event.message);
            else if (event.type === 'error') setError(event.message);
            else updateLast((last) => applyEvent(last, event));
          },
        });
      } catch (caught) {
        if (!controller.signal.aborted) fail(caught);
      } finally {
        // A turn that reset() cancelled settles later: it must not clear the busy state of the turn that replaced it.
        if (abort.current === controller) setBusy(false);
      }
    },
    [busy, fail, origin, updateLast],
  );

  const answer = useCallback(
    async (callId: string, approve: boolean) => {
      const id = conversationId.current;
      if (!id) {
        // An answer that cannot be sent must not look like a click that did nothing.
        setError('This conversation has no ID yet. Start a new conversation and try again.');
        return;
      }
      setError(null);
      setConsentUrl(undefined);
      const patch = (from: ToolCallStatus, to: ToolCallStatus) =>
        setMessages((all) =>
          all.map((m) => ({
            ...m,
            calls: m.calls.map((c) => (c.id === callId && c.status === from ? { ...c, status: to } : c)),
          })),
        );
      const answered = approve ? 'running' : 'refused';
      patch('waiting', answered);
      try {
        await confirmToolCall({ origin, conversationId: id, callId, approve });
      } catch (caught) {
        // Only a refusal by the service is final. After a lost connection the answer may not have arrived, so the buttons
        // come back; the service takes one answer per call, so a second one cannot run the change twice (#381).
        // A result that came through the stream meanwhile stays.
        const status = caught instanceof ChatError ? caught.status : undefined;
        patch(answered, status !== undefined && status >= 400 && status < 500 ? 'failed' : 'waiting');
        fail(caught);
      }
    },
    [fail, origin],
  );

  const reset = useCallback(() => {
    abort.current?.abort();
    conversationId.current = undefined;
    setMessages([]);
    setError(null);
    setConsentUrl(undefined);
    setLimit(null);
    setBusy(false);
  }, []);

  return { messages, busy, error, consentUrl, limit, send, answer, reset };
}
