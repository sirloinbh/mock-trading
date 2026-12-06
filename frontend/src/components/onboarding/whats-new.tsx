// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/onboarding/
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

type ReleaseNote = {
  /** A label such as "1.4.0" or "December". */
  version: string;
  /** `YYYY-MM-DD`; shown as written. */
  date?: string | undefined;
  items: readonly string[];
};

// What changed since the owner last looked (Atlas: whats-new), as a dialog with the newest release first. Show it
// after an update, once: the app compares the last seen version with the current one, opens it, and stores the
// current one on close. Entries are short sentences about what the owner can now do, not a changelog of commits.
function WhatsNew({
  open,
  onOpenChange,
  releases,
  title = "What's new",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  releases: readonly ReleaseNote[];
  title?: string | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent layout="sheet" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>The latest changes, newest first.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[60dvh] flex-col gap-4 overflow-y-auto">
          {releases.map((release) => (
            <section
              key={release.version}
              aria-label={release.version}
              className="flex flex-col gap-1"
            >
              <h3 className="text-body-sm font-medium">
                {release.version}
                {release.date ? (
                  <span className="ms-2 text-caption font-normal text-muted-foreground">
                    {release.date}
                  </span>
                ) : null}
              </h3>
              <ul className="list-disc ps-5 text-body-sm">
                {release.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { type ReleaseNote, WhatsNew };
