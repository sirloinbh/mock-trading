// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/account-menu/
import { useState } from 'react';

import { SignOutIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { initialsOf } from './initials';

// The account entry point in the top bar (ADR-0033 section 2, #1596): an avatar button that opens a menu with the
// signed-in user's name, email and plan, a "My account" link to the account center and "Sign out". It shows no
// account data itself: the app passes what the session holds, and the two actions are an address and a callback.

/** The account address as a link target: https, http or a path on this site. Anything else (javascript:, data:) becomes "#". */
function safeHref(href: string): string {
  const value = href.trim();
  return /^(https?:\/\/|\/(?![/\\]))/i.test(value) ? value : '#';
}

function Avatar({
  name,
  email,
  image,
  className,
}: {
  name: string;
  email: string;
  image?: string | undefined;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      aria-hidden="true"
      data-slot="account-avatar"
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-caption font-medium text-primary-foreground',
        className,
      )}
    >
      {image && !failed ? (
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initialsOf(name, email)
      )}
    </span>
  );
}

type AccountMenuProps = {
  /** Display name from the session; the initials fall back to the email when it is empty. */
  name: string;
  email: string;
  /** Plan name shown under the email, for example "Free". Left out when the user has no plan. */
  plan?: string | undefined;
  /** Profile picture address. Without it, or when it fails to load, the initials show. */
  image?: string | undefined;
  /** Address of the account center page (https://auth.daysofme.com/account). */
  accountHref: string;
  /** Called when "Sign out" is picked. The app ends the session and navigates. */
  onSignOut: () => void;
  className?: string;
  /** Open on first render. For the showcase and tests; apps leave it out. */
  defaultOpen?: boolean;
  /** Set to false to keep the page behind the menu readable by screen readers; the showcase uses it for the open story. */
  modal?: boolean;
};

function AccountMenu({
  name,
  email,
  plan,
  image,
  accountHref,
  onSignOut,
  className,
  defaultOpen,
  modal,
}: AccountMenuProps) {
  const label = name.trim() || email;
  const href = safeHref(accountHref);
  return (
    <DropdownMenu
      {...(defaultOpen !== undefined ? { defaultOpen } : {})}
      {...(modal !== undefined ? { modal } : {})}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-slot="account-menu-trigger"
          aria-label={`Account menu for ${label}`}
          className={cn(
            'inline-flex size-10 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-12',
            className,
          )}
        >
          <Avatar key={image ?? ''} name={name} email={email} image={image} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-[min(20rem,calc(100vw-1rem))] min-w-56">
        <DropdownMenuLabel className="flex items-center gap-3 font-normal">
          <Avatar key={image ?? ''} name={name} email={email} image={image} className="size-10" />
          <span className="flex min-w-0 flex-col">
            {name.trim() ? (
              <span className="truncate text-body-sm font-medium text-foreground">{name}</span>
            ) : null}
            <span className="truncate text-caption text-muted-foreground">{email}</span>
            {plan ? <span className="text-caption text-muted-foreground">Plan: {plan}</span> : null}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={href}>My account</a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onSignOut}>
          <SignOutIcon aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { AccountMenu };
export type { AccountMenuProps };
