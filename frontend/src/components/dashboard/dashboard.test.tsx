// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/dashboard/
import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { KpiCard } from '../kpi-card/kpi-card';
import { DashboardLayout, DashboardSection } from './dashboard-layout';
import { BentoGrid, BentoItem, ResponsiveGrid } from './grids';

test('the responsive grid is 1 column on a phone and adds columns up to the limit', () => {
  const { rerender } = render(<ResponsiveGrid data-testid="grid">x</ResponsiveGrid>);
  const grid = screen.getByTestId('grid');
  expect(grid.className).toContain('grid-cols-1');
  expect(grid.className).toContain('sm:grid-cols-2');
  expect(grid.className).toContain('lg:grid-cols-3');
  expect(grid.className).not.toContain('xl:grid-cols-4');
  rerender(
    <ResponsiveGrid data-testid="grid" columns={4}>
      x
    </ResponsiveGrid>,
  );
  expect(screen.getByTestId('grid').className).toContain('xl:grid-cols-4');
  rerender(
    <ResponsiveGrid data-testid="grid" columns={2}>
      x
    </ResponsiveGrid>,
  );
  expect(screen.getByTestId('grid').className).not.toContain('lg:grid-cols-3');
});

test('the bento grid is 1, 2 and 4 columns, and items span only from 640px', () => {
  render(
    <BentoGrid data-testid="bento">
      <BentoItem span="large" data-testid="big">
        a
      </BentoItem>
      <BentoItem span="wide" data-testid="wide">
        b
      </BentoItem>
      <BentoItem span="tall" data-testid="tall">
        c
      </BentoItem>
      <BentoItem data-testid="plain">d</BentoItem>
    </BentoGrid>,
  );
  const grid = screen.getByTestId('bento');
  expect(grid.className).toContain('grid-cols-1');
  expect(grid.className).toContain('lg:grid-cols-4');
  expect(screen.getByTestId('big').className).toContain('sm:col-span-2');
  expect(screen.getByTestId('big').className).toContain('sm:row-span-2');
  expect(screen.getByTestId('wide').className).toContain('sm:col-span-2');
  expect(screen.getByTestId('tall').className).toContain('sm:row-span-2');
  expect(screen.getByTestId('plain').className).not.toContain('span');
  // The markup order is the reading order.
  expect(Array.from(grid.children).map((child) => child.textContent)).toEqual(['a', 'b', 'c', 'd']);
});

test('each dashboard section is a region named by its heading', () => {
  render(
    <DashboardLayout>
      <DashboardSection title="This week" description="Compared with last week">
        <ResponsiveGrid>
          <KpiCard label="Weight" value="72" unit="kg" />
        </ResponsiveGrid>
      </DashboardSection>
      <DashboardSection title="Details" headingLevel={3}>
        <p>More</p>
      </DashboardSection>
    </DashboardLayout>,
  );
  const week = screen.getByRole('region', { name: 'This week' });
  expect(within(week).getByRole('heading', { level: 2, name: 'This week' })).toBeInTheDocument();
  expect(week).toHaveTextContent('Compared with last week');
  expect(within(week).getByText('Weight')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Details' })).toBeInTheDocument();
});
