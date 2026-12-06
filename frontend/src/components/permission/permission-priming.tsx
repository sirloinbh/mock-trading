// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/permission/
import { useId } from 'react';

import { Button } from '../ui/button';

// Explain why before the browser asks (Atlas: permission-priming). The browser shows its permission prompt once; a
// "No" there is hard to undo. So the app first says what the owner gets and asks in its own words; only the "Turn
// on" button calls `onAllow`, and the app calls `Notification.requestPermission()` there, never on page load. "Not
// now" leaves the browser prompt unused so the question can come back later. Use `PermissionRecovery` after a "No".
function PermissionPriming({
  title = 'Turn on notifications?',
  reason,
  benefits = [],
  onAllow,
  onDismiss,
  allowLabel = 'Turn on',
  dismissLabel = 'Not now',
  busy = false,
}: {
  title?: string | undefined;
  /** One sentence on what the notifications are for. */
  reason: string;
  /** Short examples of what arrives, such as "The morning briefing at 07:30". */
  benefits?: readonly string[] | undefined;
  onAllow: () => void;
  onDismiss: () => void;
  allowLabel?: string | undefined;
  dismissLabel?: string | undefined;
  busy?: boolean | undefined;
}) {
  const titleId = useId();
  return (
    <section
      data-slot="permission-priming"
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <h2 id={titleId} className="text-body font-medium">
        {title}
      </h2>
      <p className="text-body-sm text-muted-foreground">{reason}</p>
      {benefits.length > 0 ? (
        <ul className="list-disc ps-5 text-body-sm">
          {benefits.map((benefit) => (
            <li key={benefit}>{benefit}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-caption text-muted-foreground">
        Your browser will ask next. You can change this later in the settings.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAllow} disabled={busy}>
          {allowLabel}
        </Button>
        <Button variant="ghost" onClick={onDismiss} disabled={busy}>
          {dismissLabel}
        </Button>
      </div>
    </section>
  );
}

export { PermissionPriming };
