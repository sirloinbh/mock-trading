// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/settings/
import { useId } from 'react';

import { Switch } from '../ui/switch';
import { SettingsGroup, SettingsRow } from './settings-list';

type NotificationCategory = {
  id: string;
  label: string;
  description?: string | undefined;
  enabled: boolean;
};

// Which notifications the owner gets (Atlas: notification-settings): one switch per category, applied at once.
// `permission` is the browser's push permission. Only `granted` lets the switches act; with `default` the group
// says to turn push on first, with `denied` it points at the browser settings (use `PermissionRecovery` for the
// guided steps). The app saves each change; this component keeps no state.
function NotificationSettings({
  categories,
  onChange,
  permission,
  title = 'Notifications',
  pending = [],
}: {
  categories: readonly NotificationCategory[];
  onChange: (id: string, enabled: boolean) => void;
  permission: 'granted' | 'default' | 'denied';
  title?: string | undefined;
  /** Category ids whose change is being saved; their switch is disabled. */
  pending?: readonly string[] | undefined;
}) {
  const prefix = useId();
  const blocked = permission !== 'granted';
  const note =
    permission === 'denied'
      ? 'Notifications are blocked in this browser. Allow them in the browser settings for this site.'
      : permission === 'default'
        ? 'Turn on push notifications for this browser to choose what you get.'
        : undefined;
  return (
    <SettingsGroup title={title} description={note}>
      {categories.map((category) => {
        const id = `${prefix}-${category.id}`;
        return (
          <SettingsRow
            key={category.id}
            label={category.label}
            description={category.description}
            controlId={id}
          >
            <Switch
              id={id}
              checked={category.enabled && !blocked}
              disabled={blocked || pending.includes(category.id)}
              onCheckedChange={(checked) => onChange(category.id, checked)}
            />
          </SettingsRow>
        );
      })}
    </SettingsGroup>
  );
}

export { type NotificationCategory, NotificationSettings };
