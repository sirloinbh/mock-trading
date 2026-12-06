// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge cannot see the text styles in @sirloinbh/design-tokens (@utility text-body, ...), so it
// takes them for text colours and text-destructive removes them. Listing them as font sizes keeps both.
// project-standards scripts/test/cn-text-styles.test.mjs fails if this list and the tokens differ.
const TEXT_STYLES = ['body', 'body-sm', 'caption', 'meta', 'stat', 'title'];

const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: TEXT_STYLES }] } },
});

// Joins class names and lets later Tailwind classes win (shadcn/ui convention).
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Drops the keys whose value is undefined. Passing `open={undefined}` and leaving `open` out behave the same in React
// and Radix, but under exactOptionalPropertyTypes a third-party optional prop such as `open?: boolean` does not accept an
// explicit undefined, so spread the result instead: `<Dialog {...omitUndefined({ open, onOpenChange })} />`.
export function omitUndefined<T extends object>(
  props: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  // Object.fromEntries widens to a plain record; the mapped return type is what the filter above guarantees.
  return Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}
