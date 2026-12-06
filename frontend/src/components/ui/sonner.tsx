// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import type * as React from 'react';
import { useSyncExternalStore } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

import { omitUndefined } from '../../lib/utils';

// The theme follows <html class="light|dark">, or the system setting when there is no class (docs/design-system.md).
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function currentTheme(): ToasterProps['theme'] {
  const html = document.documentElement.classList;
  return html.contains('dark') ? 'dark' : html.contains('light') ? 'light' : 'system';
}

function Toaster(props: ToasterProps) {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'system' as const);
  return (
    <Sonner
      {...omitUndefined({ theme })}
      className="toaster group"
      position="top-center"
      containerAriaLabel="Notifications"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          zIndex: 'var(--z-toast)',
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
// eslint-disable-next-line react-refresh/only-export-components -- apps import toast and Toaster from one place.
export { toast } from 'sonner';
