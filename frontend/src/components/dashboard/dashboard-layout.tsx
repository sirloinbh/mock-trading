// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/dashboard/
import * as React from 'react';

import { cn } from '../../lib/utils';

// The frame of a dashboard page (Atlas: dashboard-layout): sections stacked with the standard section gap. Each
// `DashboardSection` has a heading, an optional description and its content (a `ResponsiveGrid` of KPI cards, a
// `BentoGrid`, a list). The first section is the one people look at first, so it holds the headline numbers; put detail
// below it. The page title comes from `PageHeader`, above this frame.
function DashboardLayout({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dashboard-layout"
      className={cn('flex flex-col gap-[var(--section-gap)]', className)}
      {...props}
    />
  );
}

// A titled part of the dashboard. It is a named region (`aria-labelledby` the heading) so screen reader users can jump
// between sections. `headingLevel` defaults to 2 (below the page's h1).
function DashboardSection({
  title,
  description,
  headingLevel = 2,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'section'>, 'title'> & {
  title: string;
  description?: React.ReactNode | undefined;
  headingLevel?: 2 | 3 | undefined;
}) {
  const heading = React.useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section
      data-slot="dashboard-section"
      aria-labelledby={heading}
      className={cn('flex flex-col gap-[var(--stack-gap)]', className)}
      {...props}
    >
      <div className="flex flex-col gap-1">
        <Heading id={heading} className="text-title">
          {title}
        </Heading>
        {description ? <p className="text-body-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export { DashboardLayout, DashboardSection };
