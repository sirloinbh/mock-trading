// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { Button } from './button';
import { Tooltip, TooltipProvider } from './tooltip';

function Hint() {
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip content="Delete the entry">
        <Button aria-label="Delete">x</Button>
      </Tooltip>
    </TooltipProvider>
  );
}

test('keyboard focus shows the tooltip and links it to the control', async () => {
  render(<Hint />);
  expect(screen.queryByRole('tooltip')).toBeNull();
  act(() => {
      screen.getByRole('button', { name: 'Delete' }).focus();
    });
  expect((await screen.findAllByText('Delete the entry')).length).toBeGreaterThan(0);
  expect(screen.getByRole('tooltip')).toHaveTextContent('Delete the entry');
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-describedby');
});

test('Escape closes it', async () => {
  render(<Hint />);
  act(() => {
      screen.getByRole('button', { name: 'Delete' }).focus();
    });
  await screen.findByRole('tooltip');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Delete' }), { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
});

test('the control keeps its own accessible name', () => {
  render(<Hint />);
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
});

test('a Tooltip needs no provider above it and still shows on focus (#335)', async () => {
  render(
    <Tooltip content="Delete the entry">
      <Button aria-label="Delete">x</Button>
    </Tooltip>,
  );
  act(() => {
    screen.getByRole('button', { name: 'Delete' }).focus();
  });
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete the entry');
});
