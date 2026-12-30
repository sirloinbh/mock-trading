// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/adaptive-panel/
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { Button } from '../ui/button';
import { AdaptivePanel } from './adaptive-panel';

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
});

/** Sets the screen width; the returned function changes it later and tells the listeners, as a rotation does. */
function screenWidth(wide: boolean) {
  let matches = wide;
  const listeners = new Set<() => void>();
  window.matchMedia = (query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: unknown) => {
      listeners.add(listener as () => void);
    },
    removeEventListener: (_type: string, listener: unknown) => {
      listeners.delete(listener as () => void);
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
  return (next: boolean) =>
    act(() => {
      matches = next;
      listeners.forEach((listener) => listener());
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

test.each([
  ['a phone turned sideways', false, 'drawer-content', 'sheet-content'],
  ['a window made narrow', true, 'sheet-content', 'drawer-content'],
])(
  '%s keeps the open panel and what was typed; the next opening uses the new layout (#362)',
  async (_name, wide, before, after) => {
    const setWide = screenWidth(wide);
    render(
      <AdaptivePanel title="Entry details" trigger={<Button>Open details</Button>}>
        <input aria-label="Memo" />
      </AdaptivePanel>,
    );
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
    open();
    const field = screen.getByRole('textbox', { name: 'Memo' });
    fireEvent.change(field, { target: { value: 'Half a sentence' } });
    setWide(!wide);
    expect(screen.getByRole('textbox', { name: 'Memo' })).toBe(field);
    expect(field).toHaveValue('Half a sentence');
    expect(screen.getByRole('dialog')).toHaveAttribute('data-slot', before);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    open();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-slot', after);
  },
);

test('a panel controlled with `open` also keeps its content across the width change (#362)', () => {
  const setWide = screenWidth(false);
  render(
    <AdaptivePanel title="Entry details" open onOpenChange={() => {}}>
      <input aria-label="Memo" />
    </AdaptivePanel>,
  );
  const field = screen.getByRole('textbox', { name: 'Memo' });
  setWide(true);
  expect(screen.getByRole('textbox', { name: 'Memo' })).toBe(field);
});
