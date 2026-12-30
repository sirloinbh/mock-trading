// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import type { FormEvent } from 'react';
import { expect, test, vi } from 'vitest';

import { Button } from './button';

test('a button is reachable by its name and reports clicks', () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Save</Button>);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onClick).toHaveBeenCalledOnce();
});

test('a disabled button ignores clicks', () => {
  const onClick = vi.fn();
  render(
    <Button disabled onClick={onClick}>
      Save
    </Button>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onClick).not.toHaveBeenCalled();
});

test('variants and sizes change the classes, and touch screens get 48px (#1125)', () => {
  render(
    <>
      <Button variant="destructive">Delete</Button>
      <Button variant="outline" size="icon" aria-label="Close" />
    </>,
  );
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('bg-destructive', 'h-10', 'pointer-coarse:min-h-12');
  expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('border', 'size-10', 'pointer-coarse:size-12');
});

test('asChild renders the child element, e.g. a link', () => {
  render(
    <Button asChild>
      <a href="/journal">Journal</a>
    </Button>,
  );
  expect(screen.getByRole('link', { name: 'Journal' })).toHaveAttribute('data-slot', 'button');
});

test('a button does not submit a form unless it is type="submit"', () => {
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button>Cancel</Button>
      <Button type="submit">Save</Button>
    </form>,
  );
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute('type', 'button');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

test('asChild leaves the child without a type', () => {
  render(
    <Button asChild>
      <a href="/journal">Journal</a>
    </Button>,
  );
  expect(screen.getByRole('link', { name: 'Journal' })).not.toHaveAttribute('type');
});

test('a button shows a pointer cursor, and a disabled one shows not-allowed (#1126)', () => {
  render(<Button>Save</Button>);
  expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('cursor-pointer', 'disabled:cursor-not-allowed');
});

test('the small size is 40px tall, like the default (ui-spec)', () => {
  render(<Button size="sm">Clear</Button>);
  expect(screen.getByRole('button', { name: 'Clear' })).toHaveClass('h-10', 'pointer-coarse:min-h-12');
});

test('a destructive button takes its text color from the destructive-foreground token', () => {
  render(<Button variant="destructive">Delete</Button>);
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('text-destructive-foreground');
  expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveClass('text-white');
  // The token pair passes in both modes on its own (#377).
  expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveClass('dark:bg-destructive/60');
});
