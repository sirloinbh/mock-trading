// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  // Radix closes from its own timer and then unmounts; wait for it instead of sleeping a fixed time (#1522).
  await waitFor(() => expect(screen.queryByText('Kim, owner of the workspace')).toBeNull());
});

test('the trigger stays a normal link', () => {
  render(<Person />);
  expect(screen.getByRole('link', { name: 'Kim' })).toHaveAttribute('href', '#kim');
});
