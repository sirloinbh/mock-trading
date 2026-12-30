// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/unsaved-changes/
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Spinner } from '../ui/spinner';
import type { UnsavedChangesDialogProps } from './use-unsaved-changes';

// The question that `useUnsavedChanges` asks. "Keep editing" comes first, so it has focus when the dialog opens: leaving is never one
// stray Enter away. Escape and a click outside also keep editing. Screen text stays to a title and buttons.
function UnsavedChangesDialog({
  open,
  onKeepEditing,
  onDiscard,
  onSave,
  saving,
  returnFocusRef,
  title = 'Discard unsaved changes?',
  keepLabel = 'Keep editing',
  discardLabel = 'Discard',
  saveLabel = 'Save',
}: UnsavedChangesDialogProps & {
  title?: string | undefined;
  keepLabel?: string | undefined;
  discardLabel?: string | undefined;
  saveLabel?: string | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onKeepEditing()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef.current;
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" aria-disabled={saving || undefined} onClick={onKeepEditing}>
            {keepLabel}
          </Button>
          <Button variant="destructive" aria-disabled={saving || undefined} onClick={onDiscard}>
            {discardLabel}
          </Button>
          {onSave ? (
            <Button
              aria-disabled={saving || undefined}
              aria-busy={saving || undefined}
              onClick={onSave}
            >
              {saving ? <Spinner size="sm" label="Working" /> : null}
              {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
              <span>{saveLabel}</span>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { UnsavedChangesDialog };
