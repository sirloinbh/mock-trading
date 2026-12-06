// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/scroll-aids/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { Button } from '../ui/button';
import { BackToTop } from './back-to-top';
import { hiddenEdges } from './scroll-edges';
import { ScrollShadows } from './scroll-shadows';
import { StickyActionBar } from './sticky-action-bar';

afterEach(() => vi.restoreAllMocks());

test('the action bar is a named group that sticks to the bottom and keeps the safe area', () => {
  render(
    <StickyActionBar label="Form actions">
      <Button>Save</Button>
      <Button variant="outline">Cancel</Button>
    </StickyActionBar>,
  );
  const bar = screen.getByRole('group', { name: 'Form actions' });
  expect(bar.className).toContain('sticky');
  expect(bar.className).toContain('bottom-0');
  expect(bar.className).toContain('env(safe-area-inset-bottom)');
  expect(bar).toContainElement(screen.getByRole('button', { name: 'Save' }));
});

test('the action bar is named "Actions" by default and passes className on', () => {
  render(<StickyActionBar className="bottom-14">x</StickyActionBar>);
  expect(screen.getByRole('group', { name: 'Actions' }).className).toContain('bottom-14');
});

test('hiddenEdges says where content is cut off, with 1px of slack', () => {
  expect(hiddenEdges(0, 100, 300)).toEqual({ start: false, end: true });
  expect(hiddenEdges(100, 100, 300)).toEqual({ start: true, end: true });
  expect(hiddenEdges(200, 100, 300)).toEqual({ start: true, end: false });
  expect(hiddenEdges(0.5, 100, 100.5)).toEqual({ start: false, end: false });
});

function sizeOf(el: HTMLElement, values: { top?: number; client: number; total: number }) {
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: values.client });
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: values.total });
  Object.defineProperty(el, 'scrollTop', {
    configurable: true,
    writable: true,
    value: values.top ?? 0,
  });
}

test('the scroll area is a focusable named region and shows a shadow only where content is hidden', () => {
  render(
    <ScrollShadows label="Entries">
      <p>long</p>
    </ScrollShadows>,
  );
  const area = screen.getByRole('region', { name: 'Entries' });
  expect(area).toHaveAttribute('tabindex', '0');
  const start = document.querySelector('[data-slot="scroll-shadow-start"]')!;
  const end = document.querySelector('[data-slot="scroll-shadow-end"]')!;
  expect(start).toHaveAttribute('aria-hidden', 'true');
  sizeOf(area, { client: 100, total: 300 });
  fireEvent.scroll(area);
  expect(start.className).toContain('opacity-0');
  expect(end.className).toContain('opacity-100');
  sizeOf(area, { top: 100, client: 100, total: 300 });
  fireEvent.scroll(area);
  expect(start.className).toContain('opacity-100');
  sizeOf(area, { top: 200, client: 100, total: 300 });
  fireEvent.scroll(area);
  expect(end.className).toContain('opacity-0');
});

test('a horizontal scroll area scrolls sideways', () => {
  render(
    <ScrollShadows label="Tabs" direction="horizontal">
      x
    </ScrollShadows>,
  );
  expect(screen.getByRole('region', { name: 'Tabs' }).className).toContain('overflow-x-auto');
});

test('the back-to-top button appears after the threshold and scrolls to the top', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  document.body.innerHTML = '';
  render(<BackToTop threshold={300} />);
  expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
  act(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });
    window.dispatchEvent(new Event('scroll'));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  act(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.dispatchEvent(new Event('scroll'));
  });
  expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
});

test('the jump is instant when the user asks for less motion, and focus moves to main', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 900 });
  render(
    <>
      <main id="main" tabIndex={-1}>
        content
      </main>
      <BackToTop />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  expect(document.activeElement).toBe(screen.getByRole('main'));
  window.matchMedia = original;
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
});

test('with a target it follows that element instead of the page', () => {
  const box = document.createElement('div');
  const scrollTo = vi.fn();
  box.scrollTo = scrollTo;
  Object.defineProperty(box, 'scrollTop', { configurable: true, writable: true, value: 0 });
  render(<BackToTop target={box} threshold={100} label="Top of list" />);
  expect(screen.queryByRole('button')).toBeNull();
  act(() => {
    box.scrollTop = 250;
    box.dispatchEvent(new Event('scroll'));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Top of list' }));
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
});
