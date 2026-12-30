// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/offline-banner/
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { expect, test, vi } from 'vitest';

import { CompletedText } from '../achievement/completed-text';
import { ChatInterface } from '../ai-chat/chat-interface';
import type { UploadItem } from '../file-upload/upload-files';
import { UploadQueue } from '../file-upload/upload-queue';
import { SubGoalList } from '../goal-level/sub-goal-list';
import { AutosaveIndicator } from '../inline-edit/autosave-indicator';
import { Timeline, TimelineItem } from '../list/timeline';
import { PullToRefresh } from '../touch-actions/pull-to-refresh';
import { Textarea } from '../ui/textarea';
import { OfflineBanner } from './offline-banner';

// Components whose text comes and goes with their state, on a page the browser has translated (#340).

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
const file = new File(['a'], 'a.txt', { type: 'text/plain' });
const upload = (state: Partial<UploadItem>) => (
  <UploadQueue items={[{ id: '1', file, status: 'uploading', ...state }]} onRemove={noop} />
);
const goals = (actual?: string) => (
  <SubGoalList
    groups={[
      {
        key: 'plan',
        title: 'Plan 1',
        goals: [{ id: '1', title: 'Run', done: false, target: '5 km', actual }],
      },
    ]}
  />
);

/** Name, the element before the change, the element after it, and text the page must show afterwards. */
const cases: [string, ReactElement, ReactElement, string][] = [
  [
    'AutosaveIndicator: saving to saved',
    <AutosaveIndicator status="saving" />,
    <AutosaveIndicator status="saved" />,
    'Saved',
  ],
  [
    'AutosaveIndicator: saved to failed',
    <AutosaveIndicator status="saved" />,
    <AutosaveIndicator status="error" onRetry={noop} />,
    'Could not save',
  ],
  [
    'AutosaveIndicator: failed to saving',
    <AutosaveIndicator status="error" onRetry={noop} />,
    <AutosaveIndicator status="saving" />,
    'Saving',
  ],
  [
    'Textarea: back under the limit',
    <Textarea value="abcd" limit={3} onChange={noop} />,
    <Textarea value="ab" limit={3} onChange={noop} />,
    '2/3',
  ],
  [
    'UploadQueue: uploading to done',
    upload({ progress: 40 }),
    upload({ status: 'done' }),
    'Uploaded',
  ],
  [
    'UploadQueue: failed to uploading',
    upload({ status: 'error', error: 'Too large' }),
    upload({ progress: 10 }),
    '10%',
  ],
  ['SubGoalList: the result is cleared', goals('4 km'), goals(), 'Target 5 km'],
  [
    'CompletedText: done',
    <CompletedText done={false}>Run</CompletedText>,
    <CompletedText done>Run</CompletedText>,
    'Done:',
  ],
  [
    'TimelineItem: a status appears',
    <Timeline>
      <TimelineItem title="Ordered" />
    </Timeline>,
    <Timeline>
      <TimelineItem title="Ordered" status="Done" />
    </Timeline>,
    'Done:',
  ],
  [
    'ChatInterface: the first message replaces a text hint',
    <ChatInterface messages={[]} empty="Ask anything" />,
    <ChatInterface messages={[{ id: '1', role: 'user', text: 'Hello' }]} empty="Ask anything" />,
    'Hello',
  ],
];

test.each(cases)('%s on a translated page', (_name, before, after, text) => {
  vi.spyOn(console, 'error').mockImplementation(noop);
  const { container, rerender } = render(before);
  translate(container);
  rerender(after);
  expect(container).toHaveTextContent(text);
});

test('OfflineBanner says "Back online" and then goes on a translated page', () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(noop);
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const { container } = render(<OfflineBanner />);
  expect(container).toHaveTextContent('You are offline');
  translate(container);
  online.mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect(container).toHaveTextContent('Back online');
  translate(container);
  act(() => {
    vi.advanceTimersByTime(4000);
  });
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('PullToRefresh shows its icon and text again on a translated page', async () => {
  vi.spyOn(console, 'error').mockImplementation(noop);
  let finish = noop as () => void;
  render(
    <PullToRefresh onRefresh={() => new Promise<void>((resolve) => (finish = resolve))}>
      <p>Rows</p>
    </PullToRefresh>,
  );
  const status = screen.getByRole('status');
  for (let round = 0; round < 2; round += 1) {
    fireEvent.click(screen.getByRole('button'));
    expect(status).toHaveTextContent('Refreshing');
    translate(status);
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(status).toHaveTextContent(/^$/);
  }
});
