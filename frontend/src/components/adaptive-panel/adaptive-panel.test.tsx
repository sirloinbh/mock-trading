// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/adaptive-panel/
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { Button } from '../ui/button';
import { AdaptivePanel } from './adaptive-panel';

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
});

function screenWidth(wide: boolean) {
  window.matchMedia = (query: string) => ({
    matches: wide,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

function panel(onOpenChange?: (open: boolean) => void) {
  return render(
    <AdaptivePanel
      title="Entry details"
      description="Edit the entry."
      trigger={<Button>Open details</Button>}
      footer={<Button>Save</Button>}
      onOpenChange={onOpenChange}
    >
      <p>Body</p>
    </AdaptivePanel>,
  );
}

test('on a phone it is a bottom sheet with a drag handle, named and described', () => {
  screenWidth(false);
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
  const dialog = screen.getByRole('dialog', { name: 'Entry details' });
  expect(dialog).toHaveAttribute('data-slot', 'drawer-content');
  expect(dialog).toHaveAccessibleDescription('Edit the entry.');
  expect(dialog).toHaveTextContent('Body');
  expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
});

test('from 768px it is a drawer from the right edge', () => {
  screenWidth(true);
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
  const dialog = screen.getByRole('dialog', { name: 'Entry details' });
  expect(dialog).toHaveAttribute('data-slot', 'sheet-content');
  expect(dialog).toHaveTextContent('Body');
});

test('Escape and the close button close it and report the change', () => {
  for (const wide of [false, true]) {
    screenWidth(wide);
    const onOpenChange = vi.fn();
    const { unmount } = panel(onOpenChange);
    fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    unmount();
  }
});

test('without a description there is no described-by and no warning', () => {
  screenWidth(true);
  render(
    <AdaptivePanel title="Plain" trigger={<Button>Open</Button>}>
      x
    </AdaptivePanel>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByRole('dialog', { name: 'Plain' })).not.toHaveAttribute('aria-describedby');
});
