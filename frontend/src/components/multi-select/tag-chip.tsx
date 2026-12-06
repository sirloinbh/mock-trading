// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { CloseIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// A removable chip for the selected values of MultiSelect and the tags of TagInput. The remove button is named
// "Remove <label>", so each one is unique for screen readers and voice control.
function TagChip({
  label,
  onRemove,
  disabled,
  className,
}: {
  label: string;
  onRemove: () => void;
  disabled?: boolean | undefined;
  className?: string | undefined;
}) {
  return (
    <li
      data-slot="tag-chip"
      className={cn(
        'inline-flex min-h-8 items-center gap-1 rounded-full border border-input bg-muted pr-1 pl-3 text-body-sm',
        className,
      )}
    >
      <span className="break-all">{label}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="flex size-8 cursor-pointer items-center justify-center rounded-full outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-10"
      >
        <CloseIcon className="size-4" aria-hidden />
      </button>
    </li>
  );
}

export { TagChip };
