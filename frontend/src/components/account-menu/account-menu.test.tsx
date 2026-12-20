// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/account-menu/
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { AccountMenu } from './account-menu';
import { initialsOf } from './initials';

const base = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  accountHref: 'https://auth.example.com/account',
  onSignOut: () => {},
};

function open() {
  fireEvent.keyDown(screen.getByRole('button', { name: /Account menu/ }), { key: 'Enter' });
  return screen.getByRole('menu');
}

test('the button is named after the user and shows initials when there is no image', () => {
  render(<AccountMenu {...base} />);
  const button = screen.getByRole('button', { name: 'Account menu for Ada Lovelace' });
  expect(button).toHaveTextContent('AL');
  expect(button.querySelector('img')).toBeNull();
});

test('the menu shows name, email and plan, and the two actions', () => {
  render(<AccountMenu {...base} plan="Free" />);
  const menu = open();
  expect(within(menu).getByText('Ada Lovelace')).toBeInTheDocument();
  expect(within(menu).getByText('ada@example.com')).toBeInTheDocument();
  expect(within(menu).getByText('Plan: Free')).toBeInTheDocument();
  expect(within(menu).getByRole('menuitem', { name: 'My account' })).toHaveAttribute(
    'href',
    base.accountHref,
  );
  expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
});

test('no plan line without a plan', () => {
  render(<AccountMenu {...base} />);
  expect(within(open()).queryByText(/^Plan:/)).toBeNull();
});

test('picking Sign out calls onSignOut once and closes the menu', () => {
  const onSignOut = vi.fn();
  render(<AccountMenu {...base} onSignOut={onSignOut} />);
  fireEvent.click(within(open()).getByRole('menuitem', { name: 'Sign out' }));
  expect(onSignOut).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('Escape closes the menu and returns focus to the button', async () => {
  render(<AccountMenu {...base} />);
  const button = screen.getByRole('button', { name: /Account menu/ });
  open();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  await waitFor(() => expect(button).toHaveFocus());
});

test('an image replaces the initials and is hidden from screen readers; a failing image falls back to them', () => {
  const { container } = render(<AccountMenu {...base} image="https://img.example.com/a.png" />);
  const img = container.querySelector('img');
  expect(img).toHaveAttribute('src', 'https://img.example.com/a.png');
  expect(img).toHaveAttribute('alt', '');
  fireEvent.error(img as HTMLImageElement);
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByRole('button', { name: /Account menu/ })).toHaveTextContent('AL');
});

test('with no name the email names the button and gives the initial', () => {
  render(<AccountMenu {...base} name="" email="grace.hopper@example.com" />);
  const button = screen.getByRole('button', { name: 'Account menu for grace.hopper@example.com' });
  expect(button).toHaveTextContent('GH');
});

test('the button keeps the touch size, the pointer cursor and the focus ring', () => {
  render(<AccountMenu {...base} className="ml-2" />);
  const button = screen.getByRole('button', { name: /Account menu/ });
  expect(button).toHaveClass('size-10', 'pointer-coarse:size-12', 'cursor-pointer', 'ml-2');
  expect(button.className).toContain('focus-visible:ring-');
});

test('initialsOf handles one word, many words, emoji and empty input', () => {
  expect(initialsOf('madonna', '')).toBe('M');
  expect(initialsOf('Mary Jane Watson', '')).toBe('MW');
  expect(initialsOf('😀 Smile', '')).toBe('😀S');
  expect(initialsOf('  ', 'x@y.z')).toBe('X');
  expect(initialsOf('', '')).toBe('?');
});

test('an account address that is not http, https or a site path is not linked', () => {
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,x',
    '//evil.example/account',
    ' JaVaScRiPt:1',
  ]) {
    const { unmount } = render(<AccountMenu {...base} accountHref={bad} />);
    expect(within(open()).getByRole('menuitem', { name: 'My account' })).toHaveAttribute(
      'href',
      '#',
    );
    unmount();
  }
  render(<AccountMenu {...base} accountHref="/account" />);
  expect(within(open()).getByRole('menuitem', { name: 'My account' })).toHaveAttribute(
    'href',
    '/account',
  );
});

test('a new image is tried again after an earlier one failed to load', () => {
  const { container, rerender } = render(
    <AccountMenu {...base} image="https://img.example/a.png" />,
  );
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')).toBeNull();
  rerender(<AccountMenu {...base} image="https://img.example/b.png" />);
  expect(container.querySelector('img')).toHaveAttribute('src', 'https://img.example/b.png');
});
