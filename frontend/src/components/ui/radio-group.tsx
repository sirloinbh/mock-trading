// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { RadioDotIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// Pick one of a few options that are all visible (#186). Use it for 2 to 5 choices that people compare; for more, use
// NativeSelect or Select, and for a set of options that change the view of a list, SegmentedControl. Arrow keys move
// the choice, Tab leaves the group. Name the group with `aria-label` or `aria-labelledby`. RadioCard is the same choice
// shown as a card with a short description, for options that need a sentence each (a plan, a delivery method).

function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn('grid gap-3', className)} {...props} />;
}

// The circle stays 16px; an invisible ::after area makes it 44 x 44px to tap, like Checkbox.
function RadioGroupItem({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'peer relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-input shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=checked]:border-primary dark:bg-input/30',
        "after:absolute after:-inset-[15px] after:content-['']",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator data-slot="radio-group-indicator" className="flex items-center justify-center">
        <RadioDotIcon className="size-2 fill-primary text-primary" aria-hidden />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );
}

/** One option with its label (and an optional line under it) as a single press area. */
function RadioOption({
  label,
  description,
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Item> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label
      data-slot="radio-option"
      className={cn('flex items-start gap-3 text-body-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:text-muted-foreground', className)}
    >
      <RadioGroupItem className="mt-1" {...props} />
      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        {description ? <span className="text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

/** An option shown as a card; the whole card is the press area and the chosen card has a primary border. */
function RadioCard({
  label,
  description,
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Item> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label
      data-slot="radio-card"
      className={cn(
        'flex min-h-12 cursor-pointer items-start gap-3 rounded-md border border-border p-4 text-body-sm transition-colors hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:text-muted-foreground has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-primary',
        className,
      )}
    >
      <RadioGroupItem className="mt-1" {...props} />
      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        {description ? <span className="text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

export { RadioCard, RadioGroup, RadioGroupItem, RadioOption };
