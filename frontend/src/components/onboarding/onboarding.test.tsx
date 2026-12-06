// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/onboarding/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { CoachMark } from './coach-mark';
import { SetupChecklist } from './setup-checklist';
import { WelcomeScreen } from './welcome-screen';
import { WhatsNew } from './whats-new';

test('the welcome screen has one way forward and an optional skip', () => {
  const start = vi.fn();
  const skip = vi.fn();
  render(
    <WelcomeScreen
      title="Welcome to News Digest"
      description="One place for the day's developer news."
      highlights={['A', 'B', 'C', 'D']}
      onStart={start}
      onSkip={skip}
    />,
  );
  expect(
    screen.getByRole('heading', { level: 1, name: 'Welcome to News Digest' }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(skip).toHaveBeenCalledTimes(1);
});

test('the welcome screen has no skip button when the app gives no skip', () => {
  render(<WelcomeScreen title="T" description="D" onStart={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument();
});

const steps = (done: boolean[]) =>
  done.map((isDone, index) => ({
    id: `s${index}`,
    label: `Step ${index + 1}`,
    done: isDone,
    action: { label: `Do ${index + 1}`, onClick: () => {} },
  }));

test('the checklist shows progress and an action only for steps still to do', () => {
  render(<SetupChecklist steps={steps([true, false, false])} />);
  expect(screen.getByRole('progressbar', { name: 'Setup progress' })).toHaveAttribute(
    'aria-valuenow',
    '1',
  );
  expect(screen.getByText('1 of 3 done')).toBeInTheDocument();
  expect(screen.getByText('Step 1', { exact: false })).toHaveTextContent('(done)');
  expect(screen.queryByRole('button', { name: 'Do 1' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Do 2' })).toBeInTheDocument();
});

test('a step action runs and a finished checklist says so', () => {
  const run = vi.fn();
  const { rerender } = render(
    <SetupChecklist
      steps={[{ id: 'a', label: 'A', done: false, action: { label: 'Do A', onClick: run } }]}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Do A' }));
  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('All set.')).not.toBeInTheDocument();
  rerender(<SetupChecklist steps={steps([true, true])} doneMessage="Ready to go." />);
  expect(screen.getByText('Ready to go.')).toBeInTheDocument();
});

test('a coach mark points at its control, closes with Got it and does not take focus', () => {
  const change = vi.fn();
  render(
    <CoachMark open onOpenChange={change} title="Search" description="Press / to search.">
      <button>Search</button>
    </CoachMark>,
  );
  const tip = screen.getByRole('dialog', { name: 'Search' });
  expect(within(tip).getByText('Press / to search.')).toBeInTheDocument();
  expect(tip).not.toContainElement(document.activeElement as HTMLElement);
  fireEvent.click(within(tip).getByRole('button', { name: 'Got it' }));
  expect(change).toHaveBeenCalledWith(false);
});

test('a tour coach mark shows its step and has Next and Skip tour', () => {
  const next = vi.fn();
  const change = vi.fn();
  render(
    <CoachMark
      open
      onOpenChange={change}
      title="Filters"
      description="Narrow the list."
      step={{ index: 2, total: 3 }}
      onNext={next}
    >
      <button>Filters</button>
    </CoachMark>,
  );
  expect(screen.getByText('2 of 3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(next).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }));
  expect(change).toHaveBeenCalledWith(false);
});

test('a closed coach mark shows only its control', () => {
  render(
    <CoachMark open={false} onOpenChange={() => {}} title="T" description="D">
      <button>Control</button>
    </CoachMark>,
  );
  expect(screen.getByRole('button', { name: 'Control' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test("what's new lists releases and closes", () => {
  const change = vi.fn();
  render(
    <WhatsNew
      open
      onOpenChange={change}
      releases={[
        { version: '1.4.0', date: '2026-12-05', items: ['Settings pages'] },
        { version: '1.3.0', items: ['Charts'] },
      ]}
    />,
  );
  const dialog = screen.getByRole('dialog', { name: "What's new" });
  expect(within(dialog).getByRole('region', { name: '1.4.0' })).toHaveTextContent('Settings pages');
  expect(within(dialog).getByRole('region', { name: '1.3.0' })).toHaveTextContent('Charts');
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Got it' })[0] ?? dialog);
  expect(change).toHaveBeenCalledWith(false);
});
