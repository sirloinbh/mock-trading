// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/dashboard/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Written out in full so Tailwind finds every class.
const COLUMNS = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
} as const;

// Equal cards in a grid that adds columns as the screen widens (Atlas: responsive-grid): 1 column on a phone, 2 from
// 640px, 3 from 1024px, 4 from 1280px, up to `columns` (default 3). Use it for a row of KPI cards or any set of
// cards of the same weight. The cards keep the order of the markup, so reading and tab order match what you see.
function ResponsiveGrid({
  columns = 3,
  className,
  ...props
}: React.ComponentProps<'div'> & { columns?: keyof typeof COLUMNS }) {
  return (
    <div
      data-slot="responsive-grid"
      className={cn('grid gap-[var(--stack-gap)]', COLUMNS[columns], className)}
      {...props}
    />
  );
}

const SPAN = {
  wide: 'sm:col-span-2',
  tall: 'sm:row-span-2',
  large: 'sm:col-span-2 sm:row-span-2',
} as const;

// A dashboard grid of cards of different sizes (Atlas: bento-grid): 1 column on a phone, 2 from 640px, 4 from 1024px.
// Mark the cards that matter most with `span` in `BentoItem`: `wide` (2 columns), `tall` (2 rows) or `large` (both).
// The order in the markup is the reading order and tab order, so put the most important card first; on a phone every
// card is full width in that order and the spans are ignored. `dense` fills gaps left by big cards. Use at most 1 or 2
// big cards per dashboard, or nothing stands out.
function BentoGrid({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="bento-grid"
      className={cn(
        'grid grid-flow-row-dense auto-rows-[minmax(8rem,auto)] grid-cols-1 gap-[var(--stack-gap)] sm:grid-cols-2 lg:grid-cols-4',
        className,
      )}
      {...props}
    />
  );
}

function BentoItem({
  span,
  className,
  ...props
}: React.ComponentProps<'div'> & { span?: keyof typeof SPAN }) {
  return (
    <div
      data-slot="bento-item"
      className={cn('min-w-0 [&>*]:h-full', span && SPAN[span], className)}
      {...props}
    />
  );
}

export { BentoGrid, BentoItem, ResponsiveGrid };
