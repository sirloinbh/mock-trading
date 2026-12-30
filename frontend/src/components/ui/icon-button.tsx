// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import type * as React from 'react';

import { omitUndefined } from '../../lib/utils';
import { Button } from './button';
import { Tooltip } from './tooltip';

// A button that shows only an icon. One `label` is both its accessible name (`aria-label`) and its tooltip, so the
// two never differ. The tooltip shows on pointer hover and keyboard focus; on touch the name is still read by screen
// readers. It needs no `TooltipProvider` (`Tooltip` brings its own). The icon is the child: give it `aria-hidden`.

function IconButton({
  label,
  side,
  defaultOpen,
  size = 'icon',
  variant = 'ghost',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'aria-label' | 'title'> & {
  label: string;
  side?: React.ComponentProps<typeof Tooltip>['side'];
  /** Start with the tooltip open (for a story or a screenshot). */
  defaultOpen?: boolean | undefined;
}) {
  return (
    <Tooltip content={label} side={side} {...omitUndefined({ defaultOpen })}>
      <Button data-slot="icon-button" aria-label={label} size={size} variant={variant} {...props} />
    </Tooltip>
  );
}

export { IconButton };
