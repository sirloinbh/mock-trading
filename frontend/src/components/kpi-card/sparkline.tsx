// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/kpi-card/
import { cn } from '../../lib/utils';
import { H, sparklinePoints, W } from './sparkline-points';

// A tiny trend line with no axes (Atlas: sparkline). It shows the shape of a series, not its values, so put the number
// next to it and give the line a `label` that says what it shows ("Last 7 days: up 12%"), which is what a screen
// reader reads. Without a `label` it is hidden from assistive technology. The line follows the text color, so it
// matches the theme; the last point is marked. No animation.
function Sparkline({
  values,
  label,
  className,
}: {
  values: readonly number[];
  label?: string | undefined;
  className?: string | undefined;
}) {
  const points = sparklinePoints(values);
  if (points.length === 0) return null;
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const last = points[points.length - 1];
  return (
    <svg
      data-slot="sparkline"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('h-7 w-full overflow-visible text-primary', className)}
    >
      {points.length > 1 ? (
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {last ? <circle cx={last.x} cy={last.y} r={2} fill="currentColor" /> : null}
    </svg>
  );
}

export { Sparkline };
