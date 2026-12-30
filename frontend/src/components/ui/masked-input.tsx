// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { type ComponentProps, useId, useLayoutEffect, useRef } from 'react';

import { cn } from '../../lib/utils';
import { Input } from './input';
import { caretFor, significantBefore, toDisplay, toRaw } from './input-mask';

// A number field that shows what it is while you type (#143): thousands separators and a unit, for amounts, weights and
// distances: `12,500` with a `KRW` or `kg` next to it. The value stays plain text (`12500`, `72.5`), like the kit's other
// fields, so a form and a server never see commas. Pasting `₩1,200` or `12 500 kg` keeps only the number. The caret
// stays on the same digit when separators appear. Use NumberInput when the value is stepped with − and + buttons.

function MaskedInput({
  label,
  value,
  onValueChange,
  decimals = 0,
  allowNegative = false,
  unit,
  prefix,
  className,
  inputMode,
  ref,
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type' | 'aria-label' | 'children' | 'prefix'> & {
  /** Names the field for screen readers; also use a visible label next to it. */
  label: string;
  /** The plain text value: digits, an optional `.` and `-`. */
  value: string;
  onValueChange: (value: string) => void;
  /** Digits allowed after the dot; 0 means whole numbers only. */
  decimals?: number | undefined;
  allowNegative?: boolean | undefined;
  /** Shown after the number, outside the text you edit, for example `KRW` or `kg`. Read after the label. */
  unit?: string | undefined;
  /** Shown before the number, for example `₩`. */
  prefix?: string | undefined;
}) {
  const unitId = useId();
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const display = toDisplay(value);

  // Put the caret back on the digit it was at, after React has written the grouped text.
  useLayoutEffect(() => {
    if (caret.current !== null && input.current && document.activeElement === input.current) {
      input.current.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  });

  return (
    <div data-slot="masked-input" className={cn('relative flex items-center', className)}>
      {prefix ? (
        <span aria-hidden="true" className="pointer-events-none absolute left-3 text-body-sm text-muted-foreground">
          {prefix}
        </span>
      ) : null}
      <Input
        {...props}
        ref={(node: HTMLInputElement | null) => {
          input.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        type="text"
        autoComplete="off"
        inputMode={inputMode ?? (decimals > 0 ? 'decimal' : 'numeric')}
        aria-label={label}
        aria-describedby={[props['aria-describedby'], unit ? unitId : undefined].filter(Boolean).join(' ') || undefined}
        className={cn('tabular-nums', prefix && 'pl-8', unit && 'pr-14')}
        value={display}
        onChange={(event) => {
          const typed = event.target.value;
          // A dot typed into a whole number is refused. Read as a decimal point it would cut off the digits after the caret (#355).
          if (decimals === 0 && (event.nativeEvent as InputEvent).data === '.') return;
          const next = toRaw(typed, { decimals, allowNegative });
          caret.current = caretFor(toDisplay(next), significantBefore(typed, event.target.selectionStart ?? typed.length));
          onValueChange(next);
        }}
      />
      {unit ? (
        <span id={unitId} className="pointer-events-none absolute right-3 text-body-sm text-muted-foreground">
          {unit}
        </span>
      ) : null}
    </div>
  );
}

export { MaskedInput };
