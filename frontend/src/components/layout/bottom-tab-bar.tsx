// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { Link } from 'react-router';

import { ICON_SIZE } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { type NavItem, useNavActive } from './nav-item';
import { SafeArea } from './safe-area';

/** The most tabs a phone bar holds: with more, the last one is a "More" tab that opens the full menu. */
const MAX_TABS = 5;

const TAB =
  'flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-1 text-caption outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset';

function Tab({ to, label, icon: Icon, end, activePaths }: NavItem) {
  const active = useNavActive({ to, end, activePaths });
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(TAB, active ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}
    >
      {Icon ? <Icon className={cn(ICON_SIZE.menu, 'shrink-0')} aria-hidden /> : null}
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

// The main places of an app as a row of tabs at the bottom of a phone, where the thumb is (docs/ui-components.md,
// "Navigation bars"). Use it for 3 to 5 top-level places that people switch between often. Each tab is a link to a
// route and the current one gets `aria-current="page"`; it is a navigation landmark, so give it a `label`. With more
// than 5 places pass `more`: the bar then shows the first 4 and a "More" button that runs `more.onClick` (the shell
// opens its menu). It adds the bottom safe-area inset itself. It is static here; the app shell fixes it to the bottom
// of the screen and hides it from md (768px) up, where the navigation rail takes over.
function BottomTabBar({
  label,
  items,
  more,
  className,
}: {
  label: string;
  items: readonly NavItem[];
  more?: ({ label?: string; onClick: (event: React.MouseEvent<HTMLButtonElement>) => void; icon?: NavItem['icon'] }) | undefined;
  className?: string | undefined;
}) {
  const overflow = items.length > MAX_TABS;
  const visible = overflow ? items.slice(0, MAX_TABS - 1) : items;
  const MoreIcon = more?.icon;
  return (
    <SafeArea edges={['bottom', 'left', 'right']} className={cn('border-t bg-background', className)}>
      <nav aria-label={label} data-slot="bottom-tab-bar">
        <ul className="flex">
          {visible.map((item) => (
            <li key={item.to} className="flex min-w-0 flex-1">
              <Tab {...item} />
            </li>
          ))}
          {overflow && more ? (
            <li className="flex min-w-0 flex-1">
              <button type="button" onClick={more.onClick} className={cn(TAB, 'text-muted-foreground hover:text-foreground')}>
                {MoreIcon ? <MoreIcon className={cn(ICON_SIZE.menu, 'shrink-0')} aria-hidden /> : null}
                <span>{more.label ?? 'More'}</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
    </SafeArea>
  );
}

export { BottomTabBar };
