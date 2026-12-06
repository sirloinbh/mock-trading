// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { HoverCard, HoverCardContent, HoverCardTrigger } from './hover-card';

function Person() {
  return (
    <HoverCard openDelay={0} closeDelay={0}>
      <HoverCardTrigger asChild>
        <a href="#kim">Kim</a>
      </HoverCardTrigger>
      <HoverCardContent>Kim, owner of the workspace</HoverCardContent>
    </HoverCard>
  );
}

test('keyboard focus on the link opens the preview, blur closes it', async () => {
  render(<Person />);
  expect(screen.queryByText('Kim, owner of the workspace')).toBeNull();
  fireEvent.focus(screen.getByRole('link', { name: 'Kim' }));
  expect(await screen.findByText('Kim, owner of the workspace')).toBeInTheDocument();
  fireEvent.blur(screen.getByRole('link', { name: 'Kim' }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.queryByText('Kim, owner of the workspace')).toBeNull();
});

test('the trigger stays a normal link', () => {
  render(<Person />);
  expect(screen.getByRole('link', { name: 'Kim' })).toHaveAttribute('href', '#kim');
});
