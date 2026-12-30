// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/unsaved-changes/
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useNavigate } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { onUnsavedEntry, useUnsavedChanges } from './use-unsaved-changes';

function Screen({
  dirty,
  leave,
  onSave,
}: {
  dirty: boolean;
  leave: () => void;
  onSave?: () => void | Promise<unknown>;
}) {
  const { guard, dialogProps } = useUnsavedChanges({ dirty, onSave });
  return (
    <>
      <button onClick={() => guard(leave)}>Back</button>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
}

test('a clean form leaves at once, without asking', async () => {
  const leave = vi.fn();
  render(<Screen dirty={false} leave={leave} />);
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(leave).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a changed form asks first, and Keep editing stays and returns focus to the button', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
  expect(leave).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
  expect(dialog).not.toHaveAccessibleDescription();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(leave).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus());
});

test('Escape keeps editing, and Discard runs the blocked action once', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('dialog');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(leave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  expect(leave).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('Save is offered only with onSave, runs the action after the save, and stays open when the save fails', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  const { rerender } = render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('dialog');
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  vi.spyOn(console, 'error').mockImplementation(() => {});
  rerender(<Screen dirty leave={leave} onSave={() => Promise.reject(new Error('Offline'))} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(console.error).toHaveBeenCalled());
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(leave).not.toHaveBeenCalled();

  const onSave = vi.fn(() => Promise.resolve());
  rerender(<Screen dirty leave={leave} onSave={onSave} />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
  expect(onSave).toHaveBeenCalledTimes(1);
});

test('while dirty the browser is asked before the tab closes, and not once the form is clean', () => {
  const { rerender } = renderHook(({ dirty }) => useUnsavedChanges({ dirty }), {
    initialProps: { dirty: true },
  });
  const dirtyEvent = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(dirtyEvent);
  expect(dirtyEvent.defaultPrevented).toBe(true);
  rerender({ dirty: false });
  const cleanEvent = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(cleanEvent);
  expect(cleanEvent.defaultPrevented).toBe(false);
});

test('the dialog takes its labels as props', async () => {
  function Labelled() {
    const [open, setOpen] = useState(true);
    return (
      <UnsavedChangesDialog
        open={open}
        onKeepEditing={() => setOpen(false)}
        onDiscard={() => setOpen(false)}
        saving={false}
        returnFocusRef={{ current: null }}
        title="Leave this entry?"
        keepLabel="Stay"
        discardLabel="Leave"
      />
    );
  }
  render(<Labelled />);
  expect(await screen.findByRole('dialog', { name: 'Leave this entry?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

// jsdom has a real history, so Back can be pressed with `history.back()`. It answers a moment later.
describe('with navigate, links and Back ask too (#460)', () => {
  const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

  function Form({ onSave }: { onSave?: (() => Promise<unknown>) | undefined }) {
    const [dirty, setDirty] = useState(true);
    const [tab, setTab] = useState('one');
    const navigate = useNavigate();
    const { guard, dialogProps } = useUnsavedChanges({
      dirty,
      navigate,
      onSave: onSave && (() => onSave().then(() => setDirty(false))),
    });
    return (
      <>
        <p>Form page, tab {tab}</p>
        <Link to="/other">Elsewhere</Link>
        <Link to="/form">New form</Link>
        <a href="#main">Skip</a>
        <button onClick={() => setDirty((value) => !value)}>Toggle</button>
        <button onClick={() => guard(() => setTab('two'))}>Tab two</button>
        <button
          onClick={() => {
            setDirty(false);
            void navigate('/other', { replace: onUnsavedEntry() });
          }}
        >
          Save and go
        </button>
        <UnsavedChangesDialog {...dialogProps} />
      </>
    );
  }

  const open = (onSave?: () => Promise<unknown>, address = '/form') => {
    window.history.pushState(null, '', '/earlier');
    window.history.pushState(null, '', address);
    return render(
      <StrictMode>
        <BrowserRouter>
          <Routes>
            <Route path="/form" element={<Form onSave={onSave} />} />
            <Route path="*" element={<p>Another page</p>} />
          </Routes>
        </BrowserRouter>
      </StrictMode>,
    );
  };
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const follow = (name: string) => fireEvent.click(screen.getByRole('link', { name }));
  const asked = () => screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
  const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const back = async () => {
    window.history.back();
    await settled();
  };

  beforeEach(settled);

  test('a link asks; Keep editing stays with focus on the link, Discard follows it and Back returns once', async () => {
    open();
    await settled();
    follow('Elsewhere');
    await asked();
    expect(window.location.pathname).toBe('/form');
    press('Keep editing');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Elsewhere' })).toHaveFocus());
    follow('Elsewhere');
    await asked();
    press('Discard');
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    await settled();
    expect(window.location.pathname).toBe('/other');
    await back();
    expect(window.location.pathname).toBe('/form');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Back asks every time; Discard goes to the page before', async () => {
    open();
    await settled();
    for (let i = 0; i < 2; i += 1) {
      window.history.back();
      await asked();
      expect(window.location.pathname).toBe('/form');
      press('Keep editing');
      await closed();
      expect(onUnsavedEntry()).toBe(true);
    }
    window.history.back();
    await asked();
    press('Discard');
    await waitFor(() => expect(window.location.pathname).toBe('/earlier'));
  });

  test('a form that is clean again needs one Back, and one that changed again asks', async () => {
    open();
    await settled();
    press('Toggle');
    await settled();
    expect(onUnsavedEntry()).toBe(false);
    press('Toggle');
    press('Toggle');
    press('Toggle');
    await settled();
    expect(onUnsavedEntry()).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    window.history.back();
    await asked();
    press('Keep editing');
    await closed();
    press('Toggle');
    await settled();
    expect(onUnsavedEntry()).toBe(false);
  });

  test('Save on a followed link ends on the new page, not back on the form', async () => {
    open(() => Promise.resolve());
    await settled();
    follow('Elsewhere');
    await asked();
    press('Save');
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    await settled();
    expect(window.location.pathname).toBe('/other');
  });

  test('a save that navigates by itself replaces the extra entry', async () => {
    open();
    await settled();
    press('Save and go');
    await settled();
    expect(window.location.pathname).toBe('/other');
    await back();
    expect(window.location.pathname).toBe('/form');
    expect(onUnsavedEntry()).toBe(true);
  });

  test('an action that stays on the page keeps Back guarded', async () => {
    open();
    await settled();
    press('Tab two');
    await asked();
    press('Discard');
    expect(await screen.findByText('Form page, tab two')).toBeInTheDocument();
    await waitFor(() => expect(onUnsavedEntry()).toBe(true));
    await settled();
    window.history.back();
    await asked();
  });

  test('a link to the same page asks only when the search part differs; a hash link does not', async () => {
    open(undefined, '/form?edit=7');
    await settled();
    follow('Skip');
    await settled();
    expect(window.location.hash).toBe('#main');
    expect(screen.queryByRole('dialog')).toBeNull();
    // The first Back only takes the hash off; the next one would leave.
    await back();
    expect(window.location.hash).toBe('');
    expect(screen.queryByRole('dialog')).toBeNull();
    window.history.back();
    await asked();
    press('Keep editing');
    await closed();
    follow('New form');
    await asked();
  });

  test('Back asks on a page reached through an extra entry left in the history', async () => {
    window.history.pushState(null, '', '/earlier');
    window.history.pushState({ unsavedGuard: true }, '', '/form');
    render(
      <BrowserRouter>
        <Form />
      </BrowserRouter>,
    );
    window.history.back();
    await asked();
    expect(window.location.pathname).toBe('/form');
  });
});

test('without navigate a link and the history are left alone', () => {
  const before = window.history.length;
  render(<Screen dirty leave={() => {}} />);
  expect(window.history.length).toBe(before);
});
