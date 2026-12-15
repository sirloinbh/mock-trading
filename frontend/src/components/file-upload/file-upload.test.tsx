// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/file-upload/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { FileUpload } from './file-upload';
import { formatBytes, matchesAccept, type UploadItem, validateFiles } from './upload-files';
import { UploadQueue } from './upload-queue';

const file = (name: string, type: string, size = 100) => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

test('formatBytes uses B, KB, MB and GB', () => {
  expect(formatBytes(512)).toBe('512 B');
  expect(formatBytes(1536)).toBe('1.5 KB');
  expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
  expect(formatBytes(1048575)).toBe('1 MB');
  expect(formatBytes(1073741823)).toBe('1 GB');
  expect(formatBytes(20 * 1024 * 1024 * 1024)).toBe('20 GB');
});

test('matchesAccept understands extensions, types and wildcards', () => {
  expect(matchesAccept(file('a.png', 'image/png'), 'image/*')).toBe(true);
  expect(matchesAccept(file('a.PDF', 'application/pdf'), '.pdf')).toBe(true);
  expect(matchesAccept(file('a.txt', 'text/plain'), 'image/*,.pdf')).toBe(false);
  expect(matchesAccept(file('a.txt', 'text/plain'), undefined)).toBe(true);
});

test('validateFiles gives each rejection a reason, and counts the files already queued', () => {
  const result = validateFiles(
    [
      file('ok.png', 'image/png'),
      file('big.png', 'image/png', 9000),
      file('a.txt', 'text/plain'),
      file('b.png', 'image/png'),
    ],
    { accept: 'image/*', maxSize: 5000, maxFiles: 2, currentCount: 1 },
  );
  expect(result.accepted.map((f) => f.name)).toEqual(['ok.png']);
  expect(result.rejected.map((r) => r.reason)).toEqual([
    'Larger than 4.9 KB',
    'This type of file is not accepted',
    'Only 2 files allowed',
  ]);
});

test('the button hands accepted files over and lists the rejected ones', () => {
  const onFiles = vi.fn();
  const onReject = vi.fn();
  render(<FileUpload accept="image/*" onFiles={onFiles} onReject={onReject} />);
  const input = document.querySelector('input[type=file]') as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [file('a.png', 'image/png'), file('n.txt', 'text/plain')] },
  });
  expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: 'a.png' })]);
  expect(onReject).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alert')).toHaveTextContent('n.txt: This type of file is not accepted');
});

test('dropping files works, and the zone shows the drag state', () => {
  const onFiles = vi.fn();
  const { container } = render(<FileUpload onFiles={onFiles} />);
  const zone = container.querySelector('[data-over], .border-dashed') as HTMLElement;
  fireEvent.dragOver(zone);
  expect(zone).toHaveAttribute('data-over');
  fireEvent.drop(zone, { dataTransfer: { files: [file('d.pdf', 'application/pdf')] } });
  expect(zone).not.toHaveAttribute('data-over');
  expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: 'd.pdf' })]);
});

test('pasting an image from the clipboard works, and pasted text is left alone', () => {
  const onFiles = vi.fn();
  const { container } = render(<FileUpload onFiles={onFiles} />);
  const zone = container.querySelector('.border-dashed') as HTMLElement;
  fireEvent.paste(zone, { clipboardData: { files: [] } });
  expect(onFiles).not.toHaveBeenCalled();
  fireEvent.paste(zone, { clipboardData: { files: [file('shot.png', 'image/png')] } });
  expect(onFiles).toHaveBeenCalledTimes(1);
});

test('a single-file zone keeps only the first file', () => {
  const onFiles = vi.fn();
  const { container } = render(<FileUpload multiple={false} onFiles={onFiles} />);
  fireEvent.drop(container.querySelector('.border-dashed') as HTMLElement, {
    dataTransfer: { files: [file('1.pdf', 'application/pdf'), file('2.pdf', 'application/pdf')] },
  });
  expect(onFiles.mock.calls[0]?.[0]).toHaveLength(1);
});

test('a disabled zone takes nothing', () => {
  const onFiles = vi.fn();
  const { container } = render(<FileUpload disabled onFiles={onFiles} />);
  fireEvent.drop(container.querySelector('.border-dashed') as HTMLElement, {
    dataTransfer: { files: [file('1.pdf', 'application/pdf')] },
  });
  expect(onFiles).not.toHaveBeenCalled();
});

function Queue({ initial }: { initial: UploadItem[] }) {
  const [items, setItems] = useState(initial);
  return (
    <UploadQueue
      items={items}
      onRemove={(id) => setItems((list) => list.filter((i) => i.id !== id))}
      onRetry={(id) =>
        setItems((list) => list.map((i) => (i.id === id ? { ...i, status: 'queued' as const } : i)))
      }
    />
  );
}

const items: UploadItem[] = [
  { id: '1', file: file('a.png', 'image/png', 2048), status: 'uploading', progress: 40 },
  { id: '2', file: file('b.pdf', 'application/pdf'), status: 'error', error: 'Network lost' },
  { id: '3', file: file('c.pdf', 'application/pdf'), status: 'done' },
];

test('the queue shows size, progress, status and the failure reason', () => {
  render(<Queue initial={items} />);
  expect(screen.getByRole('list', { name: 'Uploads' })).toBeInTheDocument();
  expect(screen.getByText('2 KB')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Uploading a.png' })).toHaveAttribute(
    'aria-valuenow',
    '40',
  );
  expect(screen.getByText('Uploading 40%')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Failed: Network lost');
  expect(screen.getByText('Uploaded')).toBeInTheDocument();
});

test('Retry shows only on a failed item, and Remove takes any item out', () => {
  render(<Queue initial={items} />);
  expect(screen.getAllByRole('button', { name: /^Retry / })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Retry b.pdf' }));
  expect(screen.queryByRole('button', { name: /^Retry / })).toBeNull();
  expect(screen.getByText('Waiting')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove c.pdf' }));
  expect(screen.queryByText('c.pdf')).toBeNull();
});

test('an image gets a preview that is released on unmount', () => {
  const create = vi.fn(() => 'blob:one');
  const revoke = vi.fn();
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  const { unmount, container } = render(<Queue initial={items.slice(0, 1)} />);
  expect(container.querySelector('img')).toHaveAttribute('src', 'blob:one');
  unmount();
  expect(revoke).toHaveBeenCalledWith('blob:one');
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
});

test('an empty queue renders nothing', () => {
  const { container } = render(<UploadQueue items={[]} onRemove={() => {}} />);
  expect(container).toBeEmptyDOMElement();
});
