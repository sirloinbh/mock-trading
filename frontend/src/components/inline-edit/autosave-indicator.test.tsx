// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/inline-edit/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { AutosaveIndicator } from './autosave-indicator';

test('the words of each state can be set by the app, and one left out stays English (#391)', () => {
  const labels = { saving: 'Enregistrement', saved: 'Enregistre', retry: 'Reessayer' };
  const { rerender } = render(<AutosaveIndicator status="saving" labels={labels} />);
  expect(screen.getByRole('status')).toHaveTextContent('Enregistrement');
  rerender(<AutosaveIndicator status="saved" labels={labels} />);
  expect(screen.getByRole('status')).toHaveTextContent('Enregistre');
  rerender(<AutosaveIndicator status="error" labels={labels} onRetry={() => {}} />);
  expect(screen.getByRole('status')).toHaveTextContent('Could not save');
  expect(screen.getByRole('button', { name: 'Reessayer' })).toBeInTheDocument();
});
