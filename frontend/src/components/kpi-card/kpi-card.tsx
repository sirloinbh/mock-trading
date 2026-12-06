// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/kpi-card/
import type { ReactNode } from 'react';

import { cn } from '../../lib/utils';
import { Card } from '../ui/card';
import { Sparkline } from './sparkline';

type Trend = 'up' | 'down' | 'flat';
type Tone = 'good' | 'bad' | 'neutral';

const TONE: Record<Tone, string> = {
  good: 'text-success',
  bad: 'text-destructive',
  neutral: 'text-muted-foreground',
};
const ARROW: Record<Trend, string> = { up: '▲', down: '▼', flat: '▬' };
const WORD: Record<Trend, string> = { up: 'Up', down: 'Down', flat: 'No change' };

// A dashboard card that leads with one number (Atlas: kpi-card): the label, the value with its unit, how it changed
// and a sparkline of the recent values. The change is the text `change.text` (for example "12% vs last week") with a
// direction (`up`, `down`, `flat`); the arrow and the spoken word carry the direction, and `tone` only colors it, so
// color is never the only signal. `tone` says whether the move is good or bad (a falling weight can be good), default
// neutral. `trend` is optional: omit it for a card without a line. It does not replace `StatCard` for a plain
// number with a note; use it when the movement matters.
function KpiCard({
  label,
  value,
  unit,
  change,
  trend,
  trendLabel,
  icon,
  foot,
  className,
}: {
  label: string;
  value: string;
  unit?: string | undefined;
  change?: { text: string; direction: Trend; tone?: Tone } | undefined;
  trend?: readonly number[] | undefined;
  /** What the sparkline shows, for screen readers, for example "Last 7 days". */
  trendLabel?: string | undefined;
  icon?: ReactNode | undefined;
  foot?: string | undefined;
  className?: string | undefined;
}) {
  const tone = change?.tone ?? 'neutral';
  return (
    <Card data-slot="kpi-card" className={cn('gap-3 p-4 shadow-none xl:p-5', className)}>
      <div className="flex items-center justify-between gap-2 text-caption text-muted-foreground">
        {label}
        {icon ? <span className="flex rounded-md bg-muted p-2 text-foreground">{icon}</span> : null}
      </div>
      <div data-slot="kpi-value" className="text-stat break-words">
        {value}
        {unit ? (
          <small className="ml-2 text-caption tracking-normal text-muted-foreground">{unit}</small>
        ) : null}
      </div>
      {change ? (
        <div
          data-slot="kpi-change"
          className={cn('flex items-center gap-1 text-meta font-medium', TONE[tone])}
        >
          <span aria-hidden>{ARROW[change.direction]}</span>
          <span className="sr-only">{WORD[change.direction]}: </span>
          {change.text}
        </div>
      ) : null}
      {trend && trend.length > 0 ? <Sparkline values={trend} label={trendLabel} /> : null}
      {foot ? <div className="text-meta text-muted-foreground">{foot}</div> : null}
    </Card>
  );
}

export { KpiCard, type Tone, type Trend };
