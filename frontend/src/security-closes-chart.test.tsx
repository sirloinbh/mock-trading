import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SecurityClosesChart } from './security-closes-chart';

// recharts measures its box, which jsdom does not have, so only the text alternative is checked here.
test('the chart has a text alternative with the range and the latest close (#38)', () => {
  render(
    <SecurityClosesChart
      currency="KRW"
      points={[
        { date: '2026-11-05', close: '70000.0000' },
        { date: '2026-11-06', close: '70600.0000' },
      ]}
    />,
  );
  expect(screen.getByRole('img')).toHaveAccessibleName(
    'Daily close area chart. From Nov 5 to Nov 6, the latest close is ₩70,600. All values are in the table below.',
  );
});

test('an empty list draws the empty chart', () => {
  render(<SecurityClosesChart currency="USD" points={[]} />);
  expect(screen.queryByRole('img', { name: /Daily close/ })).toBeNull();
});
