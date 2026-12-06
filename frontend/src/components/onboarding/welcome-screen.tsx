// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/onboarding/
import { useId } from 'react';

import { Button } from '../ui/button';

// The first screen a new owner sees (Atlas: welcome-screen): what the app is for in one sentence, up to three
// things it does, and one clear way forward. It fills the screen content area, not the whole window, so the app
// shell stays visible. "Skip" is always offered; the app decides where a skip goes and remembers that it was shown.
function WelcomeScreen({
  title,
  description,
  highlights = [],
  onStart,
  onSkip,
  startLabel = 'Get started',
  skipLabel = 'Skip for now',
}: {
  title: string;
  /** One sentence on what the app is for. */
  description: string;
  /** Up to three short things the app does; more are cut. */
  highlights?: readonly string[] | undefined;
  onStart: () => void;
  onSkip?: (() => void) | undefined;
  startLabel?: string | undefined;
  skipLabel?: string | undefined;
}) {
  const titleId = useId();
  return (
    <section
      data-slot="welcome-screen"
      aria-labelledby={titleId}
      className="mx-auto flex max-w-md flex-col items-center gap-4 py-8 text-center"
    >
      <h1 id={titleId} className="text-title font-semibold">
        {title}
      </h1>
      <p className="text-body text-muted-foreground">{description}</p>
      {highlights.length > 0 ? (
        <ul className="flex flex-col gap-2 text-start text-body-sm">
          {highlights.slice(0, 3).map((highlight) => (
            <li key={highlight} className="rounded-md border bg-card px-3 py-2">
              {highlight}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={onStart}>{startLabel}</Button>
        {onSkip ? (
          <Button variant="ghost" onClick={onSkip}>
            {skipLabel}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export { WelcomeScreen };
