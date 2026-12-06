// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/command-palette/
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';

type ShortcutGroup = { title: string; shortcuts: { keys: string; label: string }[] };

// The keyboard shortcuts of the app in one dialog (Atlas: keyboard-shortcuts-modal), opened with "?" (`useShortcutsKey`)
// or a menu item. Give it groups, such as "Navigation" and "Editing"; each row has the keys (for example "Ctrl+K",
// "G then D") and what they do. The rows are a description list, so a screen reader reads each key with its action.
function ShortcutsModal({
  open,
  onOpenChange,
  groups,
  title = 'Keyboard shortcuts',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: readonly ShortcutGroup[];
  title?: string | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Press Esc to close this list.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[60dvh] flex-col gap-4 overflow-y-auto">
          {groups.map((group) => (
            <section key={group.title} aria-label={group.title} className="flex flex-col gap-2">
              <h3 className="text-caption font-medium text-muted-foreground">{group.title}</h3>
              <dl className="flex flex-col gap-1">
                {group.shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.label}
                    className="flex items-center justify-between gap-3 text-body-sm"
                  >
                    <dt>{shortcut.label}</dt>
                    <dd>
                      <kbd className="rounded-sm border bg-background px-1 font-sans text-caption">
                        {shortcut.keys}
                      </kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { type ShortcutGroup, ShortcutsModal };
