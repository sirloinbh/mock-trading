// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
// The look the small overlays share (#136): popover, hover card, tooltip, dropdown menu, context menu, and the
// date and month pickers. One source, so a change to the border, shadow or layer reaches all of them.
// The layer is a token (`--z-popover`), above dialogs' content so a menu inside a dialog is visible.

// `!` because `data-[state=open]:animate-in` is the more specific rule and wins over a plain `motion-reduce:animate-none` (#449).
const motion =
  'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 motion-reduce:animate-none!';

/** A panel with room to hold content: popover, hover card, picker panels. */
export const popupClass = 'z-[var(--z-popover)] rounded-md border bg-popover p-3 text-popover-foreground shadow-md outline-none';

/** The popup panel with the open and close motion (none under reduced motion). */
export const popupMotionClass = `${popupClass} ${motion}`;

/** A short label on a dark chip; it carries no controls. */
export const tooltipClass = `z-[var(--z-popover)] max-w-xs rounded-md bg-foreground px-3 py-2 text-caption text-background ${motion}`;

/** A list of choices: dropdown menu and context menu. */
export const menuClass = `z-[var(--z-popover)] min-w-[8rem] overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md ${motion}`;

export const menuItemClass =
  "relative flex cursor-pointer items-center gap-2 rounded-sm min-h-10 px-2 py-2 text-body-sm outline-hidden select-none pointer-coarse:min-h-12 focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

export const menuLabelClass = 'px-2 py-2 text-caption font-medium text-muted-foreground';

export const menuSeparatorClass = '-mx-1 my-1 h-px bg-border';
