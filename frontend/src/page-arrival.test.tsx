import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';

import { langOf } from './format';
import { Page } from './page';
import { PageArrival } from './page-arrival';

const titles = new Map([
  ['/', 'Overview'],
  ['/settings', 'Settings'],
]);
const health = { state: 'loading' } as const;
let back: () => void;

function Screens() {
  const navigate = useNavigate();
  back = () => void navigate(-1);
  return (
    <>
      <PageArrival appName="Mock Trading" titles={titles} />
      <Link to="/settings">Go to settings</Link>
      <Routes>
        <Route path="/" element={<Page key="overview" title="Overview" health={health} />} />
        <Route
          path="/settings"
          element={<Page key="settings" title="Settings" health={health} />}
        />
      </Routes>
    </>
  );
}

const scrollTo = vi.fn();
beforeEach(() => {
  scrollTo.mockClear();
  vi.stubGlobal('scrollTo', scrollTo);
});

test('a page opened from a link starts at the top with its title and the focus on its heading (#157)', () => {
  render(<Screens />, { wrapper: MemoryRouter });
  expect(document.title).toBe('Overview · Mock Trading');
  // The first page is a real page load: the browser places it.
  expect(scrollTo).not.toHaveBeenCalled();
  expect(document.body).toHaveFocus();

  fireEvent.click(screen.getByRole('link', { name: 'Go to settings' }));
  expect(document.title).toBe('Settings · Mock Trading');
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  expect(screen.getByRole('heading', { name: 'Settings' })).toHaveFocus();
});

test('going back changes the title and leaves the scroll position to the browser (#157)', async () => {
  render(<Screens />, { wrapper: MemoryRouter });
  fireEvent.click(screen.getByRole('link', { name: 'Go to settings' }));
  scrollTo.mockClear();
  act(() => back());
  await waitFor(() => expect(document.title).toBe('Overview · Mock Trading'));
  expect(scrollTo).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Overview' })).not.toHaveFocus();
});

test('only a text with Korean letters is marked as Korean (#157)', () => {
  expect(langOf('삼성전자')).toBe('ko');
  expect(langOf('KODEX 200 인버스')).toBe('ko');
  expect(langOf('Apple Inc')).toBeUndefined();
});
