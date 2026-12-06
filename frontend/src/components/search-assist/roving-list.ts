// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import type * as React from 'react';

// Arrow keys move focus between the buttons of a list (Up, Down, Home, End) without wrapping, so a keyboard user can go
// through suggestions or recent searches with one Tab stop for the way in and the arrows for the rest.
function moveFocus(event: React.KeyboardEvent<HTMLElement>, selector: string): void {
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>(selector)];
  if (items.length === 0) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const last = items.length - 1;
  const next =
    event.key === 'ArrowDown'
      ? Math.min(at + 1, last)
      : event.key === 'ArrowUp'
        ? Math.max(at - 1, 0)
        : event.key === 'Home'
          ? 0
          : last;
  event.preventDefault();
  items[next]?.focus();
}

export { moveFocus };
