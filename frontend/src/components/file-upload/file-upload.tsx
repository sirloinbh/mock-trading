// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/file-upload/
import { type ClipboardEvent, type DragEvent, useState } from 'react';

import { UploadIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { FileField } from '../file-field/file-field';
import { type FileRejection, type FileRules, formatBytes, validateFiles } from './upload-files';

// A drop zone for uploads: drag files onto it, paste them (an image from the clipboard too), or use the button.
// Files that pass the rules go to `onFiles`; the ones turned away are listed in the zone with the reason, and also
// go to `onReject`. The app keeps the queue and does the uploading (see `UploadQueue`). The button is the keyboard
// and touch way in; drag and paste are shortcuts, never the only way.
export function FileUpload({
  accept,
  maxSize,
  maxFiles,
  currentCount,
  multiple = true,
  disabled,
  label = 'Drop files here or',
  buttonLabel = 'Choose files',
  onFiles,
  onReject,
  className,
}: FileRules & {
  multiple?: boolean | undefined;
  disabled?: boolean | undefined;
  label?: string | undefined;
  buttonLabel?: string | undefined;
  onFiles: (files: File[]) => void;
  onReject?: ((rejected: FileRejection[]) => void) | undefined;
  className?: string | undefined;
}) {
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState<FileRejection[]>([]);

  const take = (files: File[]) => {
    if (disabled || files.length === 0) return;
    const given = multiple ? files : files.slice(0, 1);
    const result = validateFiles(given, { accept, maxSize, maxFiles, currentCount });
    setRejected(result.rejected);
    if (result.rejected.length > 0) onReject?.(result.rejected);
    if (result.accepted.length > 0) onFiles(result.accepted);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setOver(false);
    take(Array.from(event.dataTransfer.files));
  };
  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    event.preventDefault();
    take(files);
  };

  const hint = [
    accept
      ? `Accepted: ${accept
          .split(',')
          .map((part) => part.trim())
          .join(', ')}`
      : null,
    maxSize !== undefined ? `Up to ${formatBytes(maxSize)} each` : null,
    maxFiles !== undefined ? `Up to ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'}` : null,
  ].filter(Boolean);

  return (
    <div data-slot="file-upload" className={cn('flex flex-col gap-2', className)}>
      <div
        data-over={over || undefined}
        className={cn(
          'flex flex-col items-center gap-2 rounded-md border border-dashed border-input p-4 text-center',
          over && 'border-primary bg-accent',
          disabled && 'opacity-50',
        )}
        onDragOver={(event) => {
          if (disabled) return;
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onPaste={onPaste}
      >
        <UploadIcon className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-body-sm">{label}</p>
        <FileField accept={accept} multiple={multiple} disabled={disabled} onFiles={take}>
          {buttonLabel}
        </FileField>
        {hint.length > 0 ? (
          <p className="text-caption text-muted-foreground">{hint.join(' · ')}</p>
        ) : null}
      </div>
      <ul
        role="alert"
        aria-label="Files not added"
        className={cn(
          'flex flex-col gap-1 text-body-sm text-destructive',
          rejected.length === 0 && 'sr-only',
        )}
      >
        {rejected.map(({ file, reason }) => (
          <li key={`${file.name}-${file.size}-${reason}`}>
            {file.name}: {reason}
          </li>
        ))}
      </ul>
    </div>
  );
}
