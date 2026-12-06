// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/achievement/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { AchievementBadge } from './achievement-badge';
import { CompletedText } from './completed-text';
import { CompletionStamp } from './completion-stamp';
import { Streak } from './streak';

test('the streak says the count and the unit in words, with the right plural', () => {
  const { rerender } = render(<Streak count={5} />);
  expect(screen.getByText('5 days streak')).toBeInTheDocument();
  rerender(<Streak count={1} />);
  expect(screen.getByText('1 day streak')).toBeInTheDocument();
  rerender(<Streak count={3} unit="week" />);
  expect(screen.getByText('3 weeks streak')).toBeInTheDocument();
});

test('a streak of zero says so, and a negative or fractional count is cleaned up', () => {
  const { container, rerender } = render(<Streak count={0} />);
  expect(screen.getByText('No streak')).toBeInTheDocument();
  expect(container.firstElementChild).toHaveAttribute('data-active', 'false');
  rerender(<Streak count={-4} />);
  expect(screen.getByText('No streak')).toBeInTheDocument();
  rerender(<Streak count={2.9} />);
  expect(screen.getByText('2 days streak')).toBeInTheDocument();
});

test('the streak shows the best run, a note, and the week with a spoken done or missed per day', () => {
  render(
    <Streak count={4} best={12} note="Log today to keep it" week={[true, true, false, true]} />,
  );
  expect(screen.getByText('Best 12')).toBeInTheDocument();
  expect(screen.getByText('Log today to keep it')).toBeInTheDocument();
  const marks = screen.getAllByRole('listitem');
  expect(marks.map((m) => m.textContent)).toEqual(['Done', 'Done', 'Missed', 'Done']);
});

test('the streak flame is hidden from screen readers', () => {
  const { container } = render(<Streak count={2} />);
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
});

test('an earned badge says Earned with its date and is drawn solid', () => {
  render(
    <AchievementBadge title="First week" description="Seven days in a row" earned date="Dec 5" />,
  );
  const badge = screen.getByRole('article');
  expect(badge).toHaveAttribute('data-earned', 'true');
  expect(badge).toHaveClass('border-solid');
  expect(screen.getByRole('heading', { level: 3, name: 'First week' })).toBeInTheDocument();
  expect(screen.getByText('Earned Dec 5')).toBeInTheDocument();
  expect(screen.getByText('Seven days in a row')).toBeInTheDocument();
});

test('a locked badge says Locked and is drawn dashed, and shows no date', () => {
  render(<AchievementBadge title="First month" earned={false} date="Dec 5" />);
  const badge = screen.getByRole('article');
  expect(badge).toHaveClass('border-dashed');
  expect(screen.getByText('Locked')).toBeInTheDocument();
  expect(screen.queryByText(/Earned/)).toBeNull();
});

test('an earned badge without a date just says Earned', () => {
  render(<AchievementBadge title="Starter" earned />);
  expect(screen.getByText('Earned')).toBeInTheDocument();
});

test('the stamp is text, with an optional date', () => {
  const { rerender } = render(<CompletionStamp />);
  expect(screen.getByText('Done')).toBeInTheDocument();
  rerender(
    <CompletionStamp label="Level 3 reached" date="Dec 5" className="absolute top-2 right-2" />,
  );
  expect(screen.getByText('Level 3 reached')).toBeInTheDocument();
  expect(screen.getByText('Dec 5')).toHaveClass('text-xs');
  expect(screen.getByText('Level 3 reached').parentElement).toHaveClass('absolute');
});

test('a finished task is crossed out and starts with a hidden Done, an open one is plain', () => {
  const { rerender } = render(<CompletedText done>Buy oats</CompletedText>);
  const done = screen.getByText('Buy oats', { exact: false });
  expect(done.closest('[data-slot="completed-text"]')).toHaveClass('line-through');
  expect(screen.getByText('Done:')).toHaveClass('sr-only');
  rerender(<CompletedText done={false}>Buy oats</CompletedText>);
  expect(screen.queryByText('Done:')).toBeNull();
  expect(screen.getByText('Buy oats')).not.toHaveClass('line-through');
});
