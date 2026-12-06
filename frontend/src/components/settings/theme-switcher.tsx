// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/settings/
import { useState } from 'react';

import { applyTheme, readTheme, type ThemeChoice } from '../../lib/theme';
import { SegmentedControl, type SegmentOption } from '../ui/segmented-control';

const ALL: readonly SegmentOption<ThemeChoice>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

// The theme choice as one segmented control (Atlas: theme-switcher), for a settings page where the choice should
// be visible at once; the app bar keeps the compact `ThemeToggle` menu. With no props it reads and applies the
// stored choice like `ThemeToggle`. Pass `value` and `onValueChange` to own the state. With fewer than two `choices`
// (an app that renders dark only) the switcher renders nothing.
function ThemeSwitcher({
  value,
  onValueChange,
  choices = ['light', 'dark', 'system'],
  label = 'Theme',
  className,
}: {
  value?: ThemeChoice | undefined;
  onValueChange?: ((value: ThemeChoice) => void) | undefined;
  choices?: readonly ThemeChoice[] | undefined;
  label?: string | undefined;
  className?: string | undefined;
}) {
  const [own, setOwn] = useState<ThemeChoice>(readTheme);
  const options = ALL.filter((option) => choices.includes(option.value));
  if (options.length < 2) return null;
  const current = value ?? own;
  return (
    <SegmentedControl
      label={label}
      options={options}
      value={current}
      className={className}
      onValueChange={(next) => {
        if (value === undefined) {
          applyTheme(next);
          setOwn(next);
        }
        onValueChange?.(next);
      }}
    />
  );
}

export { ThemeSwitcher };
