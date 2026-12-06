// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/settings/
import type * as React from 'react';
import { useId } from 'react';

import { cn } from '../../lib/utils';

// A settings page as titled groups of rows (Atlas: settings-list). Each row has a label, an optional description
// and one control on the right (a Switch, a SegmentedControl, a button) or a plain value. A group is a labelled
// <section> with a <ul>; the label of a row names its control through `controlId`, so a screen reader reads "Dark
// mode, switch, on" and a tap on the label reaches the control. On a phone the control wraps under the text, so
// nothing scrolls sideways at 360px.

function SettingsGroup({
  title,
  description,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'section'>, 'title'> & {
  title: string;
  description?: string | undefined;
}) {
  const titleId = useId();
  return (
    <section
      data-slot="settings-group"
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-2', className)}
      {...props}
    >
      <div className="px-1">
        <h2 id={titleId} className="text-body font-medium text-foreground">
          {title}
        </h2>
        {description ? <p className="text-body-sm text-muted-foreground">{description}</p> : null}
      </div>
      <ul className="divide-y divide-border rounded-lg border bg-card">{children}</ul>
    </section>
  );
}

function SettingsRow({
  label,
  description,
  controlId,
  children,
  className,
}: {
  label: string;
  description?: React.ReactNode | undefined;
  /** The `id` of the control in `children`; the label points at it. Leave it out for a plain value. */
  controlId?: string | undefined;
  children?: React.ReactNode | undefined;
  className?: string | undefined;
}) {
  const descriptionId = useId();
  return (
    <li
      data-slot="settings-row"
      className={cn(
        'flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3',
        className,
      )}
    >
      <div className="min-w-0 flex-1 basis-48">
        {controlId ? (
          <label htmlFor={controlId} className="block cursor-pointer text-body-sm font-medium">
            {label}
          </label>
        ) : (
          <p className="text-body-sm font-medium">{label}</p>
        )}
        {description ? (
          <p id={descriptionId} className="text-caption text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children ? (
        <div
          className="flex shrink-0 items-center text-body-sm text-muted-foreground"
          aria-describedby={description ? descriptionId : undefined}
        >
          {children}
        </div>
      ) : null}
    </li>
  );
}

export { SettingsGroup, SettingsRow };
