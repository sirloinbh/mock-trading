// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SafeArea } from './safe-area';

test('it pads only the named edges with the device safe-area insets', () => {
  render(
    <SafeArea edges={['bottom', 'left']} data-testid="bar" className="border-t">
      Content
    </SafeArea>,
  );
  const bar = screen.getByTestId('bar');
  expect(bar).toHaveClass('pb-[env(safe-area-inset-bottom)]', 'pl-[env(safe-area-inset-left)]', 'border-t');
  expect(bar.className).not.toContain('safe-area-inset-top');
  expect(bar.className).not.toContain('safe-area-inset-right');
  expect(bar).toHaveTextContent('Content');
});
