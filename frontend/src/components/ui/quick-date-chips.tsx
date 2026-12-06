// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { cn } from '../../lib/utils';
import { Button } from './button';
import { seoulToday } from './date-fields';
import { type DateRange, quickRange, type QuickRangeId, quickRangeLabels, rangeFits } from './date-range';

// A row of chips that fill a date or a range in one tap: Today, Yesterday, Last 7 days, This month, Last month (#142).
// A chip whose range does not fit inside `min` and `max` is disabled. A chip for a single day passes the same day as
// `from` and `to`; a screen with one date field reads `from`. The chosen chip is marked with `aria-pressed` while the
// value still equals it, so people see which period is on.

const defaults: QuickRangeId[] = ['today', 'yesterday', 'last-7-days', 'this-month', 'last-month'];

function QuickDateChips({
  label = 'Quick dates',
  value,
  onPick,
  presets = defaults,
  today = seoulToday(),
  min,
  max,
  className,
}: {
  /** Names the group for screen readers. */
  label?: string | undefined;
  /** The current range, to mark the chip that equals it. */
  value?: DateRange | undefined;
  onPick: (range: DateRange, preset: QuickRangeId) => void;
  presets?: QuickRangeId[] | undefined;
  /** Default: today in Asia/Seoul. */
  today?: string | undefined;
  min?: string | undefined;
  max?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <div role="group" aria-label={label} data-slot="quick-date-chips" className={cn('flex flex-wrap gap-2', className)}>
      {presets.map((id) => {
        const range = quickRange(id, today);
        const selected = value?.from === range.from && value?.to === range.to;
        return (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={selected ? 'default' : 'outline'}
            aria-pressed={selected}
            disabled={!rangeFits(range, min, max)}
            onClick={() => onPick(range, id)}
          >
            {quickRangeLabels[id]}
          </Button>
        );
      })}
    </div>
  );
}

export { QuickDateChips };
