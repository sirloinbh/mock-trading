// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/list/
import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { GroupedList, GroupedListGroup } from './grouped-list';
import { ListItem } from './list';
import { Timeline, TimelineItem } from './timeline';

test('each group is a named section with a sticky heading and its own list', () => {
  render(
    <GroupedList>
      <GroupedListGroup label="Nov 12" count={2}>
        <ListItem>Squat</ListItem>
        <ListItem>Bench</ListItem>
      </GroupedListGroup>
      <GroupedListGroup label="Nov 11" level={2}>
        <ListItem>Run</ListItem>
      </GroupedListGroup>
    </GroupedList>,
  );
  const first = screen.getByRole('heading', { level: 3, name: 'Nov 12 (2)' });
  expect(first).toHaveClass('sticky', 'top-0');
  expect(screen.getByRole('heading', { level: 2, name: 'Nov 11' })).toBeInTheDocument();
  const lists = screen.getAllByRole('list');
  expect(lists).toHaveLength(2);
  expect(within(lists[0] ?? document.body).getAllByRole('listitem')).toHaveLength(2);
});

test('the timeline is an ordered list; the time is a time element and the dot is hidden', () => {
  const { container } = render(
    <Timeline aria-label="History">
      <TimelineItem
        title="Deployed"
        time="Nov 12, 18:30"
        dateTime="2026-11-12T18:30"
        tone="destructive"
        status="Failed"
      >
        Rolled back.
      </TimelineItem>
      <TimelineItem title="Opened" />
    </Timeline>,
  );
  expect(screen.getByRole('list', { name: 'History' }).tagName).toBe('OL');
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  const time = container.querySelector('time');
  expect(time).toHaveAttribute('datetime', '2026-11-12T18:30');
  expect(time).toHaveTextContent('Nov 12, 18:30');
  // The status is spoken before the title, so colour is not the only signal.
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Failed: Deployed');
  expect(container.querySelector('[data-tone="destructive"]')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  expect(screen.getByText('Rolled back.')).toBeInTheDocument();
  expect(container.querySelectorAll('time')).toHaveLength(1);
});
