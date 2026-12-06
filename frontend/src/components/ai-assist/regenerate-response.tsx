// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-assist/
import type * as React from 'react';

import { RetryIcon } from '../../lib/icons';
import { Button } from '../ui/button';

// Ask for another answer to the same question (Atlas: regenerate-response). Show it only on the last answer. While the
// new answer is on its way (\`busy\`) the button says so and ignores presses; it keeps focus, so a keyboard user is not
// thrown out of the page.
function RegenerateResponse({
  onRegenerate,
  busy = false,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children'> & {
  onRegenerate: () => void;
  busy?: boolean | undefined;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-slot="regenerate-response"
      aria-disabled={busy}
      onClick={() => {
        if (!busy) onRegenerate();
      }}
      {...props}
    >
      <RetryIcon aria-hidden className={busy ? 'motion-safe:animate-spin' : undefined} />
      {busy ? 'Regenerating' : 'Regenerate'}
    </Button>
  );
}

export { RegenerateResponse };
