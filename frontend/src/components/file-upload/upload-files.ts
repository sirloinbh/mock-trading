// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/file-upload/
export type UploadStatus = 'queued' | 'uploading' | 'done' | 'error';

// One file in the queue. The app owns the list and the uploading; the kit only shows it.
export type UploadItem = {
  id: string;
  file: File;
  status: UploadStatus;
  /** 0 to 100, while `uploading`. Leave it out when the amount is unknown. */
  progress?: number | undefined;
  /** Why it failed, for `error`. */
  error?: string | undefined;
};

export type FileRejection = { file: File; reason: string };

export type FileRules = {
  /** Same text as the input's `accept`: extensions (".png"), types ("image/png") or wildcards ("image/*"). */
  accept?: string | undefined;
  /** Largest size of one file, in bytes. */
  maxSize?: number | undefined;
  /** Most files in the queue, counting the ones already in it. */
  maxFiles?: number | undefined;
  /** How many files are already in the queue. */
  currentCount?: number | undefined;
};

const roundSize = (value: number) =>
  value >= 10 || Number.isInteger(value) ? Math.round(value) : Number(value.toFixed(1));

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  // Compare the rounded size, so 1048575 bytes reads "1 MB" and never "1024 KB".
  while (roundSize(value) >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = roundSize(value);
  return `${String(text)} ${units[unit]}`;
}

export function matchesAccept(
  file: Pick<File, 'name' | 'type'>,
  accept: string | undefined,
): boolean {
  const rules = (accept ?? '')
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

// Splits files into the ones the queue takes and the ones it turns away, each with a short English reason.
export function validateFiles(
  files: readonly File[],
  { accept, maxSize, maxFiles, currentCount = 0 }: FileRules = {},
): { accepted: File[]; rejected: FileRejection[] } {
  const accepted: File[] = [];
  const rejected: FileRejection[] = [];
  for (const file of files) {
    if (!matchesAccept(file, accept))
      rejected.push({ file, reason: 'This type of file is not accepted' });
    else if (maxSize !== undefined && file.size > maxSize)
      rejected.push({ file, reason: `Larger than ${formatBytes(maxSize)}` });
    else if (maxFiles !== undefined && currentCount + accepted.length >= maxFiles)
      rejected.push({
        file,
        reason: `Only ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'} allowed`,
      });
    else accepted.push(file);
  }
  return { accepted, rejected };
}
