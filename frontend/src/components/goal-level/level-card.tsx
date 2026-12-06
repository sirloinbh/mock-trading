// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { serviceToday } from '../../lib/format';
import { cn } from '../../lib/utils';
import { ProgressBar } from '../progress-bar/progress-bar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { daysLeftText, levelName, levelPeriod, type LevelStatus } from './level-format';
import { LevelStatusBadge } from './level-status';

/** A goal of this or another app that this level depends on or relates to. `href` is usually `https://<app>/level#lv<n>`. */
export type LinkedGoal = { label: string; href: string; kind: 'prerequisite' | 'related' };

/**
 * The current level at a glance (#109): its target, the progress toward it, the days left, the status, and the goals
 * it is linked to. `rate` is the achievement rate (1 = 100 %); the bar fills up to 100 % and the text shows the real
 * rate, so 125 % reads "125% of target" with a full bar.
 */
export function LevelCard({
  goal,
  level,
  start,
  end,
  target,
  actual,
  rate,
  status,
  late = false,
  links = [],
  today = serviceToday(),
  headingLevel = 'h2',
  className,
}: {
  /** The goal's name, for example "Strength and running". */
  goal: string;
  level: number;
  start: string;
  end: string;
  /** Formatted with its unit, for example "145 kg". */
  target: string;
  actual?: string | null | undefined;
  rate?: number | null | undefined;
  status?: LevelStatus | null | undefined;
  late?: boolean | undefined;
  links?: LinkedGoal[] | undefined;
  /** YYYY-MM-DD; defaults to today in Asia/Seoul. */
  today?: string | undefined;
  headingLevel?: 'h2' | 'h3' | undefined;
  className?: string | undefined;
}) {
  const known = typeof rate === 'number' && Number.isFinite(rate);
  const percent = known ? Math.round(rate * 100) : null;
  const SubHeading = headingLevel === 'h2' ? 'h3' : 'h4';
  return (
    <Card data-slot="level-card" className={cn('gap-4', className)}>
      <CardHeader>
        <CardTitle asHeading={headingLevel}>
          {levelName(level)} · {goal}
        </CardTitle>
        <CardDescription>
          {levelPeriod(start, end)} · {daysLeftText(end, today)}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-body-sm">
            Target <strong className="font-medium tabular-nums">{target}</strong>
            {actual != null && actual !== '' && (
              <span className="text-muted-foreground">
                {' '}
                · actual <span className="tabular-nums">{actual}</span>
              </span>
            )}
          </p>
          <LevelStatusBadge status={status} late={late} />
        </div>
        <ProgressBar
          label={`Progress toward the ${levelName(level)} target`}
          value={known ? Math.max(0, Math.min(100, percent ?? 0)) : null}
          valueText={known ? `${percent}% of target` : 'No result yet'}
        />
        {links.length > 0 && (
          <section aria-label="Linked goals" className="flex flex-col gap-1">
            <SubHeading className="text-caption text-muted-foreground">Linked goals</SubHeading>
            <ul className="flex flex-col">
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md text-body-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12"
                  >
                    {link.label}
                    <span className="text-caption text-muted-foreground">
                      {link.kind === 'prerequisite' ? 'Needed first' : 'Related'}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}
