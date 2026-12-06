// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { Slider as SliderPrimitive } from 'radix-ui';
import { type ComponentProps, useId } from 'react';

import { cn, omitUndefined } from '../../lib/utils';

// Pick a value on a scale (#186). One value in `value` is a slider; two values are a range slider (a minimum and a
// maximum that cannot cross). Use it when an approximate value is fine, such as effort from 1 to 10 or a price range; when
// the exact number matters, use NumberInput or MaskedInput (a slider is hard to set to an exact value). Arrow keys move
// one `step`, Page Up and Page Down ten steps, Home and End jump to the ends. The value is shown as text next to the label
// so it is never only a thumb position. The thumbs are 20px with a 44px press area.

function Slider({
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  format = String,
  showValue = true,
  className,
  ...props
}: Omit<ComponentProps<typeof SliderPrimitive.Root>, 'value' | 'defaultValue' | 'onValueChange' | 'aria-label'> & {
  /** Names the slider; for a range the thumbs are named "<label> minimum" and "<label> maximum". */
  label: string;
  value: number[];
  onValueChange: (value: number[]) => void;
  /** How a value reads in the text next to the label, for example `(v) => v + '%'`. */
  format?: ((value: number) => string) | undefined;
  /** Show the value (or "from to") as text. Default true. */
  showValue?: boolean | undefined;
}) {
  const valueId = useId();
  const range = value.length > 1;
  const names = range ? [`${label} minimum`, `${label} maximum`] : [label];
  return (
    <div data-slot="slider-field" className={cn('flex w-full flex-col gap-2', className)}>
      {showValue ? (
        <div className="flex items-baseline justify-between gap-2 text-body-sm">
          <span className="font-medium">{label}</span>
          <output id={valueId} className="text-muted-foreground tabular-nums">
            {range ? `${format(value[0] ?? 0)} to ${format(value[1] ?? 0)}` : format(value[0] ?? 0)}
          </output>
        </div>
      ) : null}
      <SliderPrimitive.Root
        data-slot="slider"
        value={value}
        onValueChange={onValueChange}
        min={min}
        max={max}
        step={step}
        {...omitUndefined({ minStepsBetweenThumbs: range ? 0 : undefined })}
        className="relative flex h-5 w-full touch-none items-center select-none data-[disabled]:opacity-50"
        {...props}
      >
        <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-muted">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        {names.map((name, index) => (
          <SliderPrimitive.Thumb
            key={name}
            aria-label={name}
            aria-valuetext={format(value[index] ?? 0)}
            className="relative block size-5 cursor-pointer rounded-full border border-primary bg-background shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed after:absolute after:-inset-3 after:content-['']"
          />
        ))}
      </SliderPrimitive.Root>
    </div>
  );
}

export { Slider };
