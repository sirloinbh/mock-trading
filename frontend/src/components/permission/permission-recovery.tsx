// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/permission/
import { useId } from 'react';

import { Button } from '../ui/button';

// Help after the permission was denied (Atlas: permission-recovery). A page cannot ask again once the browser
// remembers "Block"; the only way back is the browser's site settings. This card says so plainly, lists the steps,
// and has "Check again" so the owner does not have to reload: the app re-reads `Notification.permission` there (or
// with `useNotificationPermission().refresh`). It names what stays off meanwhile so a denied state is not a mystery.
const DEFAULT_STEPS = [
  'Open the site settings from the lock or tune icon beside the address.',
  'Set Notifications to Allow.',
  'Come back to this page and choose Check again.',
] as const;

function PermissionRecovery({
  title = 'Notifications are blocked',
  consequence,
  steps = DEFAULT_STEPS,
  onCheckAgain,
  onDismiss,
  checking = false,
}: {
  title?: string | undefined;
  /** What does not work while blocked, such as "The morning briefing will not be pushed". */
  consequence: string;
  steps?: readonly string[] | undefined;
  onCheckAgain: () => void;
  onDismiss?: (() => void) | undefined;
  checking?: boolean | undefined;
}) {
  const titleId = useId();
  return (
    <section
      data-slot="permission-recovery"
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <h2 id={titleId} className="text-body font-medium">
        {title}
      </h2>
      <p className="text-body-sm text-muted-foreground">{consequence}</p>
      <ol className="list-decimal ps-5 text-body-sm">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onCheckAgain} disabled={checking}>
          Check again
        </Button>
        {onDismiss ? (
          <Button variant="ghost" onClick={onDismiss}>
            Dismiss
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export { PermissionRecovery };
