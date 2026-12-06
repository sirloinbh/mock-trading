// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/success/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { useReducedMotion } from '../../lib/use-reduced-motion';
import { Button } from '../ui/button';
import { Confetti, MAX_CONFETTI } from './confetti';
import { SuccessCheckmark } from './success-checkmark';
import { SuccessScreen } from './success-screen';

const original = window.matchMedia;
let listeners: Array<() => void> = [];
let reduce = false;

beforeEach(() => {
  reduce = false;
  listeners = [];
  window.matchMedia = ((query: string) => ({
    get matches() {
      return reduce;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: (_: string, fn: () => void) => {
      listeners = listeners.filter((l) => l !== fn);
    },
  })) as unknown as typeof window.matchMedia;
  vi.useFakeTimers();
});

afterEach(() => {
  window.matchMedia = original;
  vi.useRealTimers();
});

const frame = () => void act(() => vi.advanceTimersByTime(20));

function Probe() {
  return <p>{useReducedMotion() ? 'reduced' : 'full'}</p>;
}

test('useReducedMotion follows the setting, including a change while the page is open', () => {
  render(<Probe />);
  expect(screen.getByText('full')).toBeInTheDocument();
  reduce = true;
  void act(() => listeners.forEach((fn) => fn()));
  expect(screen.getByText('reduced')).toBeInTheDocument();
});

test('the checkmark says Saved politely, draws in on the next frame, and uses the shared tokens', () => {
  const { container } = render(<SuccessCheckmark />);
  const root = screen.getByRole('status');
  expect(root).toHaveTextContent('Saved');
  expect(root).toHaveAttribute('data-state', 'drawing');
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  const stroke = container.querySelector('circle');
  expect(stroke?.getAttribute('class')).toContain('duration-[var(--duration-slow)]');
  expect(stroke?.getAttribute('class')).toContain('motion-reduce:transition-none');
  expect(stroke).toHaveAttribute('stroke-dashoffset', '1');
  frame();
  expect(root).toHaveAttribute('data-state', 'drawn');
  expect(stroke).toHaveAttribute('stroke-dashoffset', '0');
});

test('under reduced motion the checkmark is complete at once, with no delay', () => {
  reduce = true;
  const { container } = render(<SuccessCheckmark label="Goal saved" />);
  expect(screen.getByRole('status')).toHaveAttribute('data-state', 'drawn');
  expect(screen.getByText('Goal saved')).toBeInTheDocument();
  expect(container.querySelector('path')?.style.transitionDelay).toBe('');
});

test('a decorative checkmark is hidden from screen readers and has no label', () => {
  const { container } = render(<SuccessCheckmark decorative />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelector('.sr-only')).toBeNull();
});

test('confetti draws the pieces by a fixed formula, hidden from screen readers, and ends with onDone', () => {
  const onDone = vi.fn();
  const first = render(<Confetti active count={10} duration={1000} onDone={onDone} />);
  const burst = first.container.querySelector('[data-slot="confetti"]');
  expect(burst).toHaveAttribute('aria-hidden', 'true');
  expect(burst).toHaveClass('pointer-events-none');
  const pieces = first.container.querySelectorAll<HTMLElement>('[data-slot="confetti-piece"]');
  expect(pieces).toHaveLength(10);
  expect(pieces[0]?.style.opacity).toBe('1');
  frame();
  expect(pieces[0]?.style.opacity).toBe('0');
  expect(onDone).not.toHaveBeenCalled();
  void act(() => vi.advanceTimersByTime(1000));
  expect(onDone).toHaveBeenCalledTimes(1);
  const styles = [...pieces].map((p) => p.style.transform);
  first.unmount();
  const second = render(<Confetti active count={10} />);
  frame();
  expect(
    [...second.container.querySelectorAll<HTMLElement>('[data-slot="confetti-piece"]')].map(
      (p) => p.style.transform,
    ),
  ).toEqual(styles);
});

test('confetti caps the piece count and renders nothing while inactive', () => {
  const { container, rerender } = render(<Confetti active count={500} />);
  expect(container.querySelectorAll('[data-slot="confetti-piece"]')).toHaveLength(MAX_CONFETTI);
  rerender(<Confetti active={false} />);
  expect(container).toBeEmptyDOMElement();
});

test('under reduced motion confetti renders nothing and finishes at once', () => {
  reduce = true;
  const onDone = vi.fn();
  const { container } = render(<Confetti active onDone={onDone} />);
  expect(container).toBeEmptyDOMElement();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('the success screen announces its title once and offers the next step', () => {
  const onNext = vi.fn();
  render(
    <SuccessScreen
      title="Level 3 reached"
      description="Three weeks in a row."
      action={<Button onClick={onNext}>Continue</Button>}
    />,
  );
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 2, name: 'Level 3 reached' })).toBeInTheDocument();
  expect(screen.getByText('Three weeks in a row.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(onNext).toHaveBeenCalledTimes(1);
});

test('a celebrating success screen bursts confetti once and then removes it', () => {
  const { container } = render(<SuccessScreen title="Goal reached" celebrate headingLevel="h3" />);
  expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
  expect(container.querySelector('[data-slot="confetti"]')).not.toBeNull();
  void act(() => vi.advanceTimersByTime(1500));
  expect(container.querySelector('[data-slot="confetti"]')).toBeNull();
});

test('a plain success screen has no confetti', () => {
  const { container } = render(<SuccessScreen title="Saved" />);
  expect(container.querySelector('[data-slot="confetti"]')).toBeNull();
});
