// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
// Plain helpers for MaskedInput (#143). The value a screen keeps is the "raw" text: digits, at most one `.` and an optional
// leading `-` (`1234567.5`). The field shows it grouped in thousands (`1,234,567.5`).

type MaskOptions = { decimals?: number; allowNegative?: boolean };

/** Raw text from whatever was typed or pasted: separators, spaces and units are dropped, extra dots and extra decimals are cut.
 *  For whole numbers the text ends at the decimal point: `1,200.50` is 1200, not 120050 (#355). */
export function toRaw(text: string, { decimals = 0, allowNegative = false }: MaskOptions = {}) {
  const negative = allowNegative && text.trim().startsWith('-');
  let integer = '';
  let fraction = '';
  let dot = false;
  for (const [index, char] of [...text].entries()) {
    if (char >= '0' && char <= '9') {
      if (dot) fraction += char;
      else integer += char;
    } else if (char === '.') {
      if (decimals > 0) dot = true;
      // The dot of an abbreviation before the number, as in `Rs. 1,200`, is not a decimal point.
      else if (integer !== '' || /\d/.test(text[index + 1] ?? '')) break;
    }
  }
  integer = integer.replace(/^0+(?=\d)/, '');
  fraction = fraction.slice(0, decimals);
  const body = dot ? `${integer || '0'}.${fraction}` : integer;
  return negative && body !== '' ? `-${body}` : negative ? '-' : body;
}

/** The raw text grouped in thousands. A trailing `.` stays, so typing `12.` is not rewritten. */
export function toDisplay(raw: string) {
  const negative = raw.startsWith('-');
  const [integer = '', fraction] = raw.replace('-', '').split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}${fraction === undefined ? '' : `.${fraction}`}`;
}

/** The number a raw value stands for, or null when it is empty or only a sign. */
export function rawNumber(raw: string) {
  const value = Number(raw);
  return raw === '' || raw === '-' || Number.isNaN(value) ? null : value;
}

/** How many characters that matter (digits, dot, sign) come before `caret` in `text`. */
export function significantBefore(text: string, caret: number) {
  return [...text.slice(0, caret)].filter((char) => /[\d.-]/.test(char)).length;
}

/** The caret position in `display` after `count` characters that matter. */
export function caretFor(display: string, count: number) {
  if (count <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < display.length; index += 1) {
    if (/[\d.-]/.test(display[index] ?? '')) seen += 1;
    if (seen === count) return index + 1;
  }
  return display.length;
}
