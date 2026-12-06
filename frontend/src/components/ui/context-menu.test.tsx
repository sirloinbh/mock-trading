// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from './context-menu';

function Row({ onRename }: { onRename: () => void }) {
  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div>Row one</div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onRename}>Rename</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive">Delete</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

test('a right click opens the menu and Enter picks an item', () => {
  const onRename = vi.fn();
  render(<Row onRename={onRename} />);
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.contextMenu(screen.getByText('Row one'));
  expect(screen.getByRole('menu')).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('data-variant', 'destructive');
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
  fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Rename' }), { key: 'Enter' });
  expect(onRename).toHaveBeenCalledOnce();
  expect(screen.queryByRole('menu')).toBeNull();
});

test('Escape closes the menu', () => {
  render(<Row onRename={() => {}} />);
  fireEvent.contextMenu(screen.getByText('Row one'));
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
});
