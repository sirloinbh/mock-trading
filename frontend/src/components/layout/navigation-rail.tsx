// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { Link } from 'react-router';

import { ICON_SIZE } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { type NavItem, useNavActive } from './nav-item';

function RailItem({ to, label, icon: Icon, end, activePaths }: NavItem) {
  const active = useNavActive({ to, end, activePaths });
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-caption outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50',
        active ? 'font-medium text-sidebar-accent-foreground' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <span
        className={cn(
          'flex h-8 w-12 items-center justify-center rounded-full',
          active ? 'bg-sidebar-accent' : 'group-hover:bg-sidebar-accent/60',
        )}
      >
        {Icon ? <Icon className={cn(ICON_SIZE.menu, 'shrink-0')} aria-hidden /> : null}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

// The main places of an app as a narrow column of icons with short labels, for tablets (768px up to 1280px), where
// the full sidebar would take too much width and a bottom bar is too far from the hands (docs/ui-components.md,
// "Navigation bars"). Use it for the same 3 to 7 places as the sidebar. Each item is a link to a route and the current
// one gets `aria-current="page"`; it is a navigation landmark, so give it a `label`. The app shell shows it from md
// and swaps it for the sidebar from xl (1280px).
function NavigationRail({
  label,
  items,
  className,
}: {
  label: string;
  items: readonly NavItem[];
  className?: string | undefined;
}) {
  return (
    <nav aria-label={label} data-slot="navigation-rail" className={cn('w-20 bg-sidebar text-sidebar-foreground', className)}>
      <ul className="flex flex-col items-stretch gap-1 p-2">
        {items.map((item) => (
          <li key={item.to}>
            <RailItem {...item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { NavigationRail };
