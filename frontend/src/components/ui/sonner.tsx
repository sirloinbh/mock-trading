// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import type * as React from 'react';
import { useEffect, useSyncExternalStore } from 'react';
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

const inToaster = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-sonner-toaster]') !== null;

// An open dialog or sheet listens on `document` and pulls back any focus that leaves it, so Alt+T could not reach a toast
// (#446). These two events stop at the body when focus moves into the toaster. React listens at or below the body and still
// gets them, and focus that moves anywhere else is pulled back as before.
function useReachableOverModals() {
  useEffect(() => {
    const { body } = document;
    const onFocusIn = (event: FocusEvent) => {
      if (inToaster(event.target)) event.stopPropagation();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (inToaster(event.relatedTarget)) event.stopPropagation();
    };
    body.addEventListener('focusin', onFocusIn);
    body.addEventListener('focusout', onFocusOut);
    return () => {
      body.removeEventListener('focusin', onFocusIn);
      body.removeEventListener('focusout', onFocusOut);
    };
  }, []);
}

function Toaster(props: ToasterProps) {
  useReachableOverModals();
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
