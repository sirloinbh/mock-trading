// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { Link, useLocation } from 'react-router';

import { ICON_SIZE } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { currentNavItem, type NavItem, useNavActive } from './nav-item';
import { SafeArea } from './safe-area';

/** The most tabs a phone bar holds: with more, the last one is a "More" tab that opens the full menu. */
const MAX_TABS = 5;

const TAB =
  'flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-1 text-caption outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset';

/** A place in the bar: a menu item, optionally with a count of things that wait there. */
export type BottomTabItem = NavItem & {
  /** Shown as a small badge on the tab and spoken with its name ("Reviews, 3"). 0 or undefined shows none. */
  count?: number | undefined;
  /** What the count means, for the spoken name: "due" makes it "Reviews, 3 due". */
  countLabel?: string | undefined;
};

type MoreTab = {
  label?: string | undefined;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  icon?: NavItem['icon'];
  /** Show the button with 5 places or fewer too, for a menu that holds pages without a tab. It takes one of the 5 tabs. */
  always?: boolean | undefined;
  /**
   * Gives the button the current-page look: pass true while its menu is open or shows the current page. When undefined,
   * it is current on the pages of `items` that have no tab.
   */
  active?: boolean | undefined;
};

const tabClass = (active: boolean) =>
  cn(TAB, active ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground');

function Tab({ to, label, icon: Icon, end, activePaths, count, countLabel }: BottomTabItem) {
  const active = useNavActive({ to, end, activePaths });
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      aria-label={count ? [`${label}, ${count}`, countLabel].filter(Boolean).join(' ') : undefined}
      className={tabClass(active)}
    >
      {Icon || count ? (
        <span className="relative">
          {Icon ? <Icon className={cn(ICON_SIZE.menu, 'shrink-0')} aria-hidden /> : null}
          {count ? (
            <span
              aria-hidden
              data-slot="bottom-tab-count"
              className={cn(
                'block min-w-5 rounded-full bg-destructive px-1 text-center text-caption leading-4 text-destructive-foreground',
                Icon && 'absolute -top-1.5 left-2.5',
              )}
            >
              {count}
            </span>
          ) : null}
        </span>
      ) : null}
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

// The main places of an app as a row of tabs at the bottom of a phone, where the thumb is (docs/ui-components.md,
// "Navigation bars"). Use it for 3 to 5 top-level places that people switch between often. Each tab is a link to a
// route and the current one gets `aria-current="page"`; it is a navigation landmark, so give it a `label`. With more
// than 5 places pass `more`: the bar then shows the first 4 and a "More" button that runs `more.onClick` (the shell
// opens its menu). The button announces that it opens a dialog, so open a sheet or a dialog from it. With `more.always`
// it is there for any number of places. It adds the bottom safe-area inset itself. It is static here; the app shell fixes it to the bottom
// of the screen and hides it from md (768px) up, where the navigation rail takes over.
function BottomTabBar({
  label,
  items,
  more,
  className,
}: {
  label: string;
  items: readonly BottomTabItem[];
  more?: MoreTab | undefined;
  className?: string | undefined;
}) {
  const { pathname } = useLocation();
  const overflow = items.length > (more?.always ? MAX_TABS - 1 : MAX_TABS);
  const visible = overflow ? items.slice(0, MAX_TABS - 1) : items;
  const MoreIcon = more?.icon;
  const moreActive = more?.active ?? currentNavItem(items.slice(visible.length), pathname) !== undefined;
  return (
    <SafeArea edges={['bottom', 'left', 'right']} className={cn('border-t bg-background', className)}>
      <nav aria-label={label} data-slot="bottom-tab-bar">
        <ul className="flex">
          {visible.map((item) => (
            <li key={item.to} className="flex min-w-0 flex-1">
              <Tab {...item} />
            </li>
          ))}
          {more && (overflow || more.always) ? (
            <li className="flex min-w-0 flex-1">
              <button
                type="button"
                onClick={more.onClick}
                aria-haspopup="dialog"
                aria-current={moreActive ? 'true' : undefined}
                className={tabClass(moreActive)}
              >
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
