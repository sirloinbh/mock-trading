// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { Popover as PopoverPrimitive } from 'radix-ui';
import { type ComponentProps, useState } from 'react';

import { CalendarIcon, NextIcon, PreviousIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from './button';
import { clampDate, monthNames, seoulToday } from './date-fields';
import { formatMonth, monthOf, parseMonth } from './date-range';
import { Input } from './input';
import { popupClass } from './overlay-styles';

// A month, as `YYYY-MM` (#142): a text field (type `2026-11`, paste or clear) plus a popover with a year header and the
// twelve months. Use it for monthly summaries and statements, where a day would be noise. `min` and `max` are months and
// grey out the months and years outside them. Like DateField the value is a string: a full month, or whatever is typed
// so far, or "" when cleared; the form and the server still validate it.


function MonthField({
  label,
  value,
  onValueChange,
  min,
  max,
  today = seoulToday(),
  required,
  className,
  ...props
}: Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange' | 'type' | 'min' | 'max' | 'aria-label' | 'children'
> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  min?: string | undefined;
  max?: string | undefined;
  /** Default: today in Asia/Seoul. */
  today?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const current = monthOf(`${value}-01`) || monthOf(today);
  // The nearest allowed month, so a range far from today opens on a year with months to pick (#359).
  const startYear = () => parseMonth(clampDate(current, min, max))?.year ?? 2000;
  const [year, setYear] = useState(startYear);
  const selected = parseMonth(value);
  const thisMonth = today.slice(0, 7);
  const out = (month: string) => (min !== undefined && month < min) || (max !== undefined && month > max);
  const lower = `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setYear(startYear());
        setOpen(next);
      }}
    >
      <PopoverPrimitive.Anchor asChild>
        <div data-slot="month-field" className={cn('flex items-center gap-1', className)}>
          <Input
            {...props}
            type="text"
            autoComplete="off"
            placeholder="YYYY-MM"
            maxLength={7}
            aria-label={label}
            required={required}
            className="min-w-0 flex-1 md:pointer-coarse:text-body"
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
          />
          <PopoverPrimitive.Trigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Pick ${lower} from a list of months`}
              disabled={props.disabled || props.readOnly}
            >
              <CalendarIcon aria-hidden />
            </Button>
          </PopoverPrimitive.Trigger>
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content align="start" sideOffset={4} aria-label="Months" className={popupClass}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Previous year"
              disabled={min !== undefined && formatMonth(year - 1, 12) < min}
              onClick={() => setYear(year - 1)}
            >
              <PreviousIcon aria-hidden />
            </Button>
            <span aria-live="polite" className="text-body-sm font-medium">
              {year}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Next year"
              disabled={max !== undefined && formatMonth(year + 1, 1) > max}
              onClick={() => setYear(year + 1)}
            >
              <NextIcon aria-hidden />
            </Button>
          </div>
          <div role="group" aria-label={`Months of ${year}`} className="grid grid-cols-3 gap-1">
            {monthNames.map((name, index) => {
              const month = formatMonth(year, index + 1);
              const isSelected = selected?.year === year && selected.month === index + 1;
              return (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'ghost'}
                  aria-pressed={isSelected}
                  aria-current={month === thisMonth ? 'date' : undefined}
                  disabled={out(month)}
                  className={cn(month === thisMonth && !isSelected && 'underline')}
                  onClick={() => {
                    onValueChange(month);
                    setOpen(false);
                  }}
                >
                  {name.slice(0, 3)}
                  <span className="sr-only">{name.slice(3)}</span>
                </Button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={out(thisMonth)}
              onClick={() => {
                onValueChange(thisMonth);
                setOpen(false);
              }}
            >
              This month
            </Button>
            {!required && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onValueChange('');
                  setOpen(false);
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { MonthField };
