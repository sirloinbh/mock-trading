// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/file-upload/
import { useEffect, useState } from 'react';

import { CloseIcon, RetryIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { ProgressBar } from '../progress-bar/progress-bar';
import { Button } from '../ui/button';
import { formatBytes, type UploadItem } from './upload-files';

const STATUS_TEXT: Record<UploadItem['status'], string> = {
  queued: 'Waiting',
  uploading: 'Uploading',
  done: 'Uploaded',
  error: 'Failed',
};

// One string, not several: page translation replaces bare text, and React cannot remove a part of it then (#340).
function statusText({ status, progress, error }: UploadItem): string {
  if (status === 'uploading' && typeof progress === 'number')
    return `${STATUS_TEXT.uploading} ${Math.round(progress)}%`;
  if (status === 'error' && error) return `${STATUS_TEXT.error}: ${error}`;
  return STATUS_TEXT[status];
}

// A small picture of an image file. The object URL is made and released here, so a removed item leaves nothing
// behind. Other files, and a browser with no object URLs (tests), show no picture.
function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => {
      URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [file]);
  if (!url) return null;
  return <img src={url} alt="" className="size-10 shrink-0 rounded-sm border object-cover" />;
}

// The list of files an app is uploading: a preview for images, the size, progress while uploading, the reason when
// one fails with a Retry, and a Remove for each. The status text is in the page for screen readers, and the failure
// reason is announced (role="alert"). Controlled: the app owns `items`, `onRetry` and `onRemove`.
export function UploadQueue({
  items,
  onRetry,
  onRemove,
  label = 'Uploads',
  className,
}: {
  items: readonly UploadItem[];
  onRetry?: ((id: string) => void) | undefined;
  onRemove: (id: string) => void;
  label?: string | undefined;
  className?: string | undefined;
}) {
  if (items.length === 0) return null;
  return (
    <ul
      data-slot="upload-queue"
      aria-label={label}
      className={cn('flex flex-col gap-2', className)}
    >
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3 rounded-md border p-3">
          <Preview file={item.file} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-body-sm">
              <span className="min-w-0 font-medium break-all">{item.file.name}</span>
              <span className="shrink-0 text-muted-foreground">{formatBytes(item.file.size)}</span>
            </div>
            {item.status === 'uploading' ? (
              <ProgressBar label={`Uploading ${item.file.name}`} value={item.progress} hideLabel />
            ) : null}
            <p
              className={cn(
                'text-caption',
                item.status === 'error' ? 'text-destructive' : 'text-muted-foreground',
              )}
              role={item.status === 'error' ? 'alert' : undefined}
            >
              {statusText(item)}
            </p>
          </div>
          {item.status === 'error' && onRetry ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Retry ${item.file.name}`}
              onClick={() => onRetry(item.id)}
            >
              <RetryIcon aria-hidden />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${item.file.name}`}
            onClick={() => onRemove(item.id)}
          >
            <CloseIcon aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}
