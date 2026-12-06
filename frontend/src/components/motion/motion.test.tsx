// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/motion/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { Collapse } from './collapse';
import { PageTransition, Reveal, Stagger } from './reveal';

test('Reveal enters with the token duration and ease, and the animation is removed under reduced motion', () => {
  render(<Reveal variant="slide-up">Saved</Reveal>);
  const el = screen.getByText('Saved');
  expect(el).toHaveClass(
    'animate-in',
    'fade-in',
    'slide-in-from-bottom-2',
    'motion-reduce:animate-none',
  );
  expect(el.className).toContain('duration-[var(--duration-normal)]');
  expect(el.className).toContain('ease-[var(--ease-out)]');
  expect(el).toHaveAttribute('data-variant', 'slide-up');
});

test('the pop variant uses the spring ease and a delay is written in stagger steps', () => {
  render(
    <Reveal variant="pop" delay={3}>
      Pop
    </Reveal>,
  );
  const el = screen.getByText('Pop');
  expect(el.className).toContain('ease-[var(--ease-spring)]');
  expect(el.className).not.toContain('ease-[var(--ease-out)]');
  expect(el.style.animationDelay).toBe('calc(var(--stagger-step) * 3)');
});

test('without a delay no animation delay is set, and className and props reach the element', () => {
  render(
    <Reveal className="mt-2" data-testid="r">
      Body
    </Reveal>,
  );
  const el = screen.getByTestId('r');
  expect(el.style.animationDelay).toBe('');
  expect(el).toHaveClass('mt-2');
});

test('Stagger delays each child by one step and caps the delay', () => {
  render(
    <Stagger>
      {Array.from({ length: 12 }, (_, i) => (
        <p key={i}>{`Row ${i}`}</p>
      ))}
    </Stagger>,
  );
  const items = document.querySelectorAll<HTMLElement>('[data-slot="stagger-item"]');
  expect(items).toHaveLength(12);
  expect(items[0]?.style.animationDelay).toBe('calc(var(--stagger-step) * 0)');
  expect(items[3]?.style.animationDelay).toBe('calc(var(--stagger-step) * 3)');
  expect(items[11]?.style.animationDelay).toBe('calc(var(--stagger-step) * 8)');
  expect(items[0]).toHaveClass('motion-reduce:animate-none');
});

test('Stagger keeps list semantics with as="ul"', () => {
  render(
    <Stagger as="ul">
      <span>One</span>
      <span>Two</span>
    </Stagger>,
  );
  expect(screen.getByRole('list')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

test('PageTransition mounts its content again when the route key changes', () => {
  const { rerender } = render(<PageTransition routeKey="/home">Home</PageTransition>);
  const first = screen.getByText('Home');
  expect(first).toHaveAttribute('data-route', '/home');
  rerender(<PageTransition routeKey="/home">Home</PageTransition>);
  expect(screen.getByText('Home')).toBe(first);
  rerender(<PageTransition routeKey="/plan">Plan</PageTransition>);
  expect(screen.getByText('Plan')).not.toBe(first);
  expect(screen.queryByText('Home')).toBeNull();
});

test('Collapse hides a closed block from focus and screen readers, and shows an open one', () => {
  const { rerender } = render(
    <Collapse open={false} id="more">
      <button type="button">Inside</button>
    </Collapse>,
  );
  const root = document.getElementById('more') as HTMLElement;
  expect(root).toHaveAttribute('inert');
  expect(root).toHaveAttribute('aria-hidden', 'true');
  expect(root).toHaveClass('grid-rows-[0fr]');
  expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
  rerender(
    <Collapse open id="more">
      <button type="button">Inside</button>
    </Collapse>,
  );
  expect(root).not.toHaveAttribute('inert');
  expect(root).toHaveAttribute('aria-hidden', 'false');
  expect(root).toHaveClass('grid-rows-[1fr]', 'motion-reduce:transition-none');
  expect(screen.getByRole('button', { name: 'Inside' })).toBeInTheDocument();
});
