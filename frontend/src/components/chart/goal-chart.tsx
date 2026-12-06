// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { useId } from 'react';

import { cn } from '../../lib/utils';
import { formatValue } from './chart-data';

// Progress toward a target (#157): a bullet chart (one bar, a target mark, quality bands) and a gauge (a half circle).
// Both are `role="meter"` with a name and a spoken value, so a screen reader hears "Savings, 800,000 of 1,000,000";
// the drawing is decorative. Colours are theme tokens; the target is a line, not only a colour, so it survives
// without colour vision. Text is HTML, so the 12px floor holds. A ring would repeat the gauge, so it is not built.

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

type Tone = 'primary' | 'success' | 'warning' | 'destructive';

const toneBar: Record<Tone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};
const toneStroke: Record<Tone, string> = {
  primary: 'stroke-primary',
  success: 'stroke-success',
  warning: 'stroke-warning',
  destructive: 'stroke-destructive',
};

type Band = { /** Where the band ends, in the value's unit. */ upTo: number; label: string };

function spoken(
  value: number,
  target: number | undefined,
  format: (n: number) => string,
  text?: string,
) {
  if (text) return text;
  return target === undefined ? format(value) : `${format(value)} of ${format(target)}`;
}

function BulletChart({
  label,
  value,
  target,
  max,
  bands,
  format = formatValue,
  valueText,
  tone = 'primary',
  className,
}: {
  /** What is measured, for example "Savings". Always the accessible name. */
  label: string;
  value: number;
  /** The goal; drawn as a line across the bar. */
  target?: number | undefined;
  /** The end of the scale. Defaults to the largest of the value, the target and the last band. */
  max?: number | undefined;
  /** Quality bands behind the bar, from the start of the scale; each ends at `upTo`. Their labels are spoken. */
  bands?: Band[] | undefined;
  format?: ((n: number) => string) | undefined;
  /** Replaces the spoken and shown text, for example "800,000 of 1,000,000 KRW". */
  valueText?: string | undefined;
  tone?: Tone | undefined;
  className?: string | undefined;
}) {
  const labelId = useId();
  const end = max ?? Math.max(value, target ?? 0, ...(bands ?? []).map((b) => b.upTo), 1);
  const at = (n: number) => `${(clamp(n, 0, end) / end) * 100}%`;
  const band = bands?.find((b) => value <= b.upTo);
  const text = spoken(value, target, format, valueText);
  return (
    <div data-slot="bullet-chart" className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-baseline justify-between gap-3 text-body-sm">
        <span id={labelId}>{label}</span>
        <span className="text-muted-foreground tabular-nums">{text}</span>
      </div>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={clamp(value, 0, end)}
        aria-valuetext={band ? `${text}, ${band.label}` : text}
        className="relative h-6 w-full overflow-hidden rounded-sm bg-muted"
      >
        {bands?.map((b, i) => (
          <span
            key={`${b.label}-${i}`}
            aria-hidden
            className="absolute inset-y-0 left-0 border-r border-background bg-accent"
            style={{
              width: at(b.upTo),
              opacity: 0.35 + 0.65 * ((bands.length - i) / bands.length),
            }}
          />
        ))}
        <span
          aria-hidden
          className={cn('absolute top-2 h-2 rounded-full', toneBar[tone])}
          style={{ left: 0, width: at(value) }}
        />
        {target !== undefined ? (
          <span
            aria-hidden
            data-slot="bullet-target"
            className="absolute inset-y-1 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: at(target) }}
          />
        ) : null}
      </div>
      {bands && bands.length > 0 ? (
        <ul className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
          {bands.map((b, i) => (
            <li key={`${b.label}-${i}`}>
              {b.label} up to {format(b.upTo)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const CENTER = 60;
const RADIUS = 50;

const arcPoint = (fraction: number) => {
  const angle = Math.PI * (1 - fraction);
  return [CENTER + RADIUS * Math.cos(angle), CENTER - RADIUS * Math.sin(angle)] as const;
};

function Gauge({
  label,
  value,
  min = 0,
  max = 100,
  target,
  format = formatValue,
  valueText,
  tone = 'primary',
  className,
}: {
  /** What is measured. Always the accessible name. */
  label: string;
  value: number;
  min?: number | undefined;
  max?: number | undefined;
  /** A goal; drawn as a tick across the arc. */
  target?: number | undefined;
  format?: ((n: number) => string) | undefined;
  /** Replaces the spoken text and the number in the middle, for example "72 of 100". */
  valueText?: string | undefined;
  tone?: Tone | undefined;
  className?: string | undefined;
}) {
  const labelId = useId();
  const span = max - min || 1;
  const fraction = clamp((value - min) / span, 0, 1);
  const [x, y] = arcPoint(fraction);
  const goal = target === undefined ? null : clamp((target - min) / span, 0, 1);
  const text = spoken(value, target, format, valueText);
  const full = `M ${CENTER - RADIUS} ${CENTER} A ${RADIUS} ${RADIUS} 0 0 1 ${CENTER + RADIUS} ${CENTER}`;
  return (
    <figure data-slot="gauge" className={cn('m-0 flex w-full max-w-60 flex-col gap-1', className)}>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamp(value, min, max)}
        aria-valuetext={text}
        className="relative"
      >
        <svg viewBox="0 0 120 66" aria-hidden className="block w-full" fill="none">
          <path d={full} strokeWidth={10} strokeLinecap="round" className="stroke-accent" />
          {fraction > 0 ? (
            <path
              d={`M ${CENTER - RADIUS} ${CENTER} A ${RADIUS} ${RADIUS} 0 0 1 ${x} ${y}`}
              strokeWidth={10}
              strokeLinecap="round"
              className={toneStroke[tone]}
            />
          ) : null}
          {goal !== null ? (
            <line
              data-slot="gauge-target"
              x1={CENTER + (RADIUS - 8) * Math.cos(Math.PI * (1 - goal))}
              y1={CENTER - (RADIUS - 8) * Math.sin(Math.PI * (1 - goal))}
              x2={CENTER + (RADIUS + 8) * Math.cos(Math.PI * (1 - goal))}
              y2={CENTER - (RADIUS + 8) * Math.sin(Math.PI * (1 - goal))}
              strokeWidth={2}
              className="stroke-foreground"
            />
          ) : null}
        </svg>
        <span className="absolute inset-x-0 bottom-0 text-center text-title font-semibold tabular-nums">
          {valueText ?? format(value)}
        </span>
      </div>
      <figcaption id={labelId} className="text-center text-body-sm text-muted-foreground">
        {label}
      </figcaption>
    </figure>
  );
}

export { BulletChart, Gauge };
export type { Band as BulletBand };
