// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/trash/
// How long a deleted record is still kept (see trash.tsx).

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days a deleted record is still kept (0 on the last day, never negative). `deletedAt` is an ISO time or a Date. */
function daysLeft(deletedAt: string | Date, retentionDays = 30, now: Date = new Date()): number {
  const deleted = deletedAt instanceof Date ? deletedAt.getTime() : Date.parse(deletedAt);
  if (Number.isNaN(deleted)) return 0;
  const left = Math.ceil((deleted + retentionDays * DAY_MS - now.getTime()) / DAY_MS);
  return Math.min(retentionDays, Math.max(0, left));
}

/** "30 days left", "1 day left", "Last day". */
function keptText(days: number): string {
  if (days <= 0) return 'Last day';
  return days === 1 ? '1 day left' : `${days} days left`;
}

export { daysLeft, keptText };
