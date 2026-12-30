// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/busy-button/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { expect, test, vi } from 'vitest';

import { FeedbackButton } from '../feedback-button/feedback-button';
import { RetryButton } from '../load-state/load-state';
import { LoadMore } from '../long-list/load-more';
import { SessionTimeoutWarning } from '../session-timeout/session-timeout-warning';
import { TypeToConfirm } from '../type-to-confirm/type-to-confirm';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { UnsavedChangesDialog } from '../unsaved-changes/unsaved-changes-dialog';
import { BusyButton } from './busy-button';

// Every button that puts a Spinner in front of its label, on a page the browser has translated (#339).

/** Chrome's page translation swaps each text node for a <font> element that holds the translation. */
function translate(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) {
    const font = document.createElement('font');
    font.textContent = 'Translated';
    text.replaceWith(font);
  }
}

const noop = () => undefined;
const never = () => new Promise<void>(noop);
const press = (button: HTMLElement) => () => fireEvent.click(button);

/** Each case renders the idle button and returns it with the step that starts the wait. */
const cases: Record<string, () => { button: HTMLElement; start: () => void; stop?: () => void }> = {
  BusyButton: () => {
    const { rerender } = render(<BusyButton>Save</BusyButton>);
    return {
      button: screen.getByRole('button', { name: 'Save' }),
      start: () => rerender(<BusyButton busy>Save</BusyButton>),
      stop: () => rerender(<BusyButton>Save</BusyButton>),
    };
  },
  RetryButton: () => {
    const { rerender } = render(<RetryButton onRetry={noop} />);
    return {
      button: screen.getByRole('button', { name: 'Try again' }),
      start: () => rerender(<RetryButton onRetry={noop} pending />),
      stop: () => rerender(<RetryButton onRetry={noop} />),
    };
  },
  LoadMore: () => {
    const { rerender } = render(<LoadMore hasMore onLoadMore={noop} />);
    return {
      button: screen.getByRole('button', { name: 'Load more' }),
      start: () => rerender(<LoadMore hasMore loading onLoadMore={noop} />),
      stop: () => rerender(<LoadMore hasMore onLoadMore={noop} />),
    };
  },
  ConfirmDialog: () => {
    render(<ConfirmDialog open title="Delete entry?" onConfirm={never} />);
    const button = screen.getByRole('button', { name: 'Delete' });
    return { button, start: press(button) };
  },
  TypeToConfirm: () => {
    render(<TypeToConfirm open title="Delete project?" expected="Bench" onConfirm={never} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Bench' } });
    const button = screen.getByRole('button', { name: 'Delete' });
    return { button, start: press(button) };
  },
  UnsavedChangesDialog: () => {
    const dialog = (saving: boolean) => (
      <UnsavedChangesDialog
        open
        saving={saving}
        onKeepEditing={noop}
        onDiscard={noop}
        onSave={noop}
        returnFocusRef={createRef<HTMLElement>()}
      />
    );
    const { rerender } = render(dialog(false));
    return {
      button: screen.getByRole('button', { name: 'Save' }),
      start: () => rerender(dialog(true)),
      stop: () => rerender(dialog(false)),
    };
  },
  FeedbackButton: () => {
    render(<FeedbackButton onSend={never} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Hello' } });
    const button = screen.getByRole('button', { name: 'Send' });
    return { button, start: press(button) };
  },
  SessionTimeoutWarning: () => {
    render(<SessionTimeoutWarning expiresAt={Date.now() + 60_000} onExtend={never} />);
    const button = screen.getByRole('button', { name: 'Stay signed in' });
    return { button, start: press(button) };
  },
};

test.each(Object.entries(cases))('%s shows its spinner on a translated page', (_name, setup) => {
  vi.spyOn(console, 'error').mockImplementation(noop);
  const { button, start, stop } = setup();
  translate(button);
  act(start);
  expect(button).toBeInTheDocument();
  expect(button.querySelector('[data-slot="spinner"]')).toBeInTheDocument();
  if (!stop) return;
  act(stop);
  expect(button.querySelector('[data-slot="spinner"]')).toBeNull();
});
