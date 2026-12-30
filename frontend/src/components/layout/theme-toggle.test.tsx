// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { ThemeToggle } from './theme-toggle';

afterEach(cleanup);

test('the theme menu works with no TooltipProvider above it: tooltip on focus, menu opens (#335)', async () => {
  render(<ThemeToggle />);
  const button = screen.getByRole('button', { name: /^Theme: / });
  act(() => button.focus());
  expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Theme: /);
  fireEvent.keyDown(button, { key: 'Enter' });
  expect(screen.getByRole('menu')).toBeInTheDocument();
});
