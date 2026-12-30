// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { IconButton } from './icon-button';
import { TooltipProvider } from './tooltip';

function Bar({ onClick }: { onClick?: () => void }) {
  return (
    <TooltipProvider delayDuration={0}>
      <IconButton label="Search this app" onClick={onClick}>
        <span aria-hidden>?</span>
      </IconButton>
    </TooltipProvider>
  );
}

test('the label is the accessible name, and the button is a 40px ghost icon button', () => {
  render(<Bar />);
  const button = screen.getByRole('button', { name: 'Search this app' });
  expect(button).toHaveClass('size-10', 'pointer-coarse:size-12', 'cursor-pointer');
  expect(button).toHaveAttribute('type', 'button');
});

test('keyboard focus shows the same label as a tooltip, Escape and blur hide it', async () => {
  render(<Bar />);
  const button = screen.getByRole('button', { name: 'Search this app' });
  expect(screen.queryByRole('tooltip')).toBeNull();
  act(() => button.focus());
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Search this app');
  fireEvent.keyDown(button, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
  act(() => button.blur());
  act(() => button.focus());
  await screen.findByRole('tooltip');
  act(() => button.blur());
  expect(screen.queryByRole('tooltip')).toBeNull();
});

test('pointer hover shows the tooltip', async () => {
  render(<Bar />);
  fireEvent.pointerMove(screen.getByRole('button', { name: 'Search this app' }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Search this app');
});

test('clicking still works and passes other props through', () => {
  const onClick = vi.fn();
  render(<Bar onClick={onClick} />);
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('an IconButton needs no provider above it and still shows its tooltip on focus (#335)', async () => {
  render(
    <IconButton label="Search this app">
      <span aria-hidden>?</span>
    </IconButton>,
  );
  act(() => {
    screen.getByRole('button', { name: 'Search this app' }).focus();
  });
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Search this app');
});
