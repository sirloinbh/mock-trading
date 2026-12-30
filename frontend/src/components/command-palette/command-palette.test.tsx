// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/command-palette/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { CommandPalette } from './command-palette';
import { ShortcutsModal } from './shortcuts-modal';
import { usePaletteShortcut, useShortcutsKey } from './use-palette-shortcuts';

const run = vi.fn();
const commands = [
  { id: 'day', label: 'Go to day log', group: 'Go to', onSelect: () => run('day') },
  {
    id: 'week',
    label: 'Go to week',
    group: 'Go to',
    shortcut: 'G then W',
    onSelect: () => run('week'),
  },
  {
    id: 'backup',
    label: 'Download backup',
    keywords: ['export'],
    group: 'Actions',
    onSelect: () => run('backup'),
  },
];

function Palette({ onOpenChange = () => {} }: { onOpenChange?: (open: boolean) => void }) {
  return <CommandPalette open onOpenChange={onOpenChange} commands={commands} />;
}

const field = () => screen.getByRole('combobox', { name: 'Command' });

test('it shows the commands grouped, with shortcuts, before anything is typed', () => {
  render(<Palette />);
  expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(3);
  expect(screen.getByRole('group', { name: 'Actions' })).toHaveTextContent('Download backup');
  expect(screen.getByText('G then W')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('3 commands');
});

test('typing filters by label and keywords', () => {
  render(<Palette />);
  fireEvent.change(field(), { target: { value: 'export' } });
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Download backup']);
  fireEvent.change(field(), { target: { value: 'zzz' } });
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(screen.getByRole('status')).toHaveTextContent('No commands');
  expect(screen.getByText(/No commands match/)).toBeInTheDocument();
});

test('arrows move the highlight and Enter closes the palette, then runs the command', () => {
  run.mockClear();
  const onOpenChange = vi.fn();
  render(<Palette onOpenChange={onOpenChange} />);
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(field()).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1]?.id);
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(run).toHaveBeenCalledWith('week');
  fireEvent.keyDown(field(), { key: 'ArrowUp' });
  fireEvent.keyDown(field(), { key: 'ArrowUp' });
  expect(field()).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[2]?.id);
});

test('clicking a command runs it', () => {
  run.mockClear();
  render(<Palette />);
  fireEvent.click(screen.getByRole('option', { name: /Go to day log/ }));
  expect(run).toHaveBeenCalledWith('day');
});

function Keys({ plainK = false }: { plainK?: boolean }) {
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  usePaletteShortcut(() => setPalette(true), { plainK });
  useShortcutsKey(() => setHelp(true));
  return (
    <>
      <input aria-label="Field" />
      <output>{`${palette ? 'palette' : ''}${help ? 'help' : ''}`}</output>
    </>
  );
}

test('Ctrl+Shift+P opens the palette, Ctrl+K only when asked, and ? only outside a field', () => {
  const { rerender } = render(<Keys />);
  const status = () => document.querySelector('output')!.textContent;
  fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
  expect(status()).toBe('');
  fireEvent.keyDown(document, { key: 'P', ctrlKey: true, shiftKey: true });
  expect(status()).toBe('palette');
  fireEvent.keyDown(screen.getByLabelText('Field'), { key: '?' });
  expect(status()).toBe('palette');
  fireEvent.keyDown(document.body, { key: '?' });
  expect(status()).toBe('palettehelp');
  rerender(<Keys plainK />);
});

test('Ctrl+K opens the palette when plainK is set', () => {
  render(<Keys plainK />);
  fireEvent.keyDown(document, { key: 'k', metaKey: true });
  expect(document.querySelector('output')!.textContent).toBe('palette');
});

test('the shortcuts dialog lists each group with keys and actions', () => {
  render(
    <ShortcutsModal
      open
      onOpenChange={() => {}}
      groups={[
        {
          title: 'Navigation',
          shortcuts: [
            { keys: 'Ctrl+K', label: 'Search' },
            { keys: 'G then D', label: 'Go to day log' },
          ],
        },
        { title: 'Help', shortcuts: [{ keys: '?', label: 'Show shortcuts' }] },
      ]}
    />,
  );
  const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const nav = within(dialog).getByRole('region', { name: 'Navigation' });
  expect(within(nav).getByText('Search')).toBeInTheDocument();
  expect(within(nav).getByText('Ctrl+K').tagName).toBe('KBD');
  expect(within(dialog).getByRole('region', { name: 'Help' })).toHaveTextContent('Show shortcuts');
});

test('the arrow keys keep the highlighted option in view, the pointer does not scroll (#372)', () => {
  // jsdom has no scrollIntoView (#372).
  const scroll = vi.fn<(this: Element, options: unknown) => void>();
  Element.prototype.scrollIntoView = scroll;
  render(<Palette />);
  for (const option of screen.getAllByRole('option')) {
    fireEvent.mouseEnter(option);
    fireEvent.mouseMove(option);
  }
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  const active = field().getAttribute('aria-activedescendant');
  expect(scroll.mock.contexts[0]?.id).toBe(active);
});
