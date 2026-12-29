// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/src/standard/
// File upload and CSV export helpers every app shares (ASVS V12, sirloinbh/shared-security#35).
//
//   import { checkUpload, cleanFileName, csvCell, toCsv } from './standard/files.js';
//
//   const checked = checkUpload(buffer, { maxBytes: 5_000_000, allow: ['png', 'jpeg', 'webp'], declared: req.get('content-type') });
//   if (!checked.ok) return res.status(checked.status).json({ error: checked.message });
//   const name = cleanFileName(originalName);            // before it is stored or put in Content-Disposition
//   res.type('text/csv').send(toCsv([header, ...rows]));  // every cell is escaped
//
// The type comes from the bytes (magic numbers), never from the file name or the declared Content-Type: a declared
// type that disagrees with the bytes is refused. A CSV cell that starts with =, +, -, @, a tab or a carriage return is a
// formula when a spreadsheet opens it, so it gets a leading apostrophe (OWASP "CSV injection").

export type FileKind = 'png' | 'jpeg' | 'webp' | 'gif' | 'heic' | 'pdf' | 'xlsx' | 'xls' | 'zip' | 'csv' | 'json' | 'text';

const MIME: Record<FileKind, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  zip: 'application/zip',
  csv: 'text/csv',
  json: 'application/json',
  text: 'text/plain',
};

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) => signature.every((b, i) => bytes[offset + i] === b);
const ascii = (bytes: Uint8Array, text: string, offset = 0) => [...text].every((c, i) => bytes[offset + i] === c.charCodeAt(0));

/** True when the bytes are valid UTF-8 with no NUL byte: text, not a binary file renamed. */
function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/**
 * The kind of file the bytes are, or null. Binary kinds come from their magic numbers; a file with none that is valid UTF-8
 * text is `json` when it parses as an object or array, `csv` when it has a delimiter on its first line, else `text`.
 * An `xlsx` and any other zip look the same at the start: a zip is `xlsx` only when it holds the workbook part.
 */
export function sniffFileKind(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (ascii(bytes, 'RIFF') && ascii(bytes, 'WEBP', 8)) return 'webp';
  if (ascii(bytes, 'GIF87a') || ascii(bytes, 'GIF89a')) return 'gif';
  if (ascii(bytes, 'ftyp', 4) && ['heic', 'heix', 'hevc', 'mif1', 'msf1'].some((brand) => ascii(bytes, brand, 8))) return 'heic';
  if (ascii(bytes, '%PDF-')) return 'pdf';
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'xls';
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) return containsAscii(bytes, 'xl/workbook.xml') ? 'xlsx' : 'zip';
  if (!isText(bytes)) return null;
  const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, '');
  const trimmed = text.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(text);
      return 'json';
    } catch {
      // not JSON: fall through
    }
  }
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  return /[,;\t]/.test(firstLine) ? 'csv' : 'text';
}

/** Whether the ASCII text occurs in the bytes (zip entry names are stored uncompressed). */
function containsAscii(bytes: Uint8Array, text: string): boolean {
  const first = text.charCodeAt(0);
  for (let i = bytes.indexOf(first); i !== -1 && i <= bytes.length - text.length; i = bytes.indexOf(first, i + 1)) if (ascii(bytes, text, i)) return true;
  return false;
}

export type UploadRule = {
  /** The most bytes accepted. */
  maxBytes: number;
  /** The kinds accepted. `csv` also accepts plain `text` that has no delimiter on its first line only when `text` is listed. */
  allow: readonly FileKind[];
  /** The Content-Type the client declared (or the extension's type). When given, it must name the kind the bytes are. */
  declared?: string | undefined;
};

export type UploadCheck = { ok: true; kind: FileKind; mime: string; ext: string } | { ok: false; reason: 'empty' | 'too_large' | 'type_not_allowed' | 'type_mismatch'; status: 400 | 413 | 415; message: string };

const EXT: Record<FileKind, string> = { png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif', heic: 'heic', pdf: 'pdf', xlsx: 'xlsx', xls: 'xls', zip: 'zip', csv: 'csv', json: 'json', text: 'txt' };

// Declared types that are the same kind as the bytes (a browser sends several for CSV and xlsx).
const SAME: Partial<Record<FileKind, readonly string[]>> = {
  jpeg: ['image/jpeg', 'image/jpg', 'image/pjpeg'],
  heic: ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'],
  csv: ['text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain'],
  text: ['text/plain'],
  xls: ['application/vnd.ms-excel'],
  zip: ['application/zip', 'application/x-zip-compressed'],
};

/** Checks size and real type of an uploaded file. The refusal carries the HTTP status to answer with. */
export function checkUpload(bytes: Uint8Array, rule: UploadRule): UploadCheck {
  if (bytes.length === 0) return { ok: false, reason: 'empty', status: 400, message: 'The file is empty.' };
  if (bytes.length > rule.maxBytes) return { ok: false, reason: 'too_large', status: 413, message: `The file is larger than ${Math.floor(rule.maxBytes / 1000)} KB.` };
  const kind = sniffFileKind(bytes);
  // A CSV with one column has no delimiter and sniffs as text: it is accepted where csv is allowed and text is not listed only if it is text.
  const accepted = kind && (rule.allow.includes(kind) || (kind === 'text' && rule.allow.includes('csv')));
  if (!kind || !accepted) return { ok: false, reason: 'type_not_allowed', status: 415, message: `This file type is not allowed. Allowed: ${rule.allow.join(', ')}.` };
  if (rule.declared) {
    const declared = rule.declared.split(';', 1).join('').trim().toLowerCase();
    const known = declared && declared !== 'application/octet-stream';
    const names = [MIME[kind], ...(SAME[kind] ?? []), ...(kind === 'text' ? SAME.csv ?? [] : [])];
    if (known && !names.includes(declared)) return { ok: false, reason: 'type_mismatch', status: 415, message: 'The file content does not match its declared type.' };
  }
  return { ok: true, kind, mime: MIME[kind], ext: EXT[kind] };
}

/**
 * A file name that is safe to store or to put in Content-Disposition: no path, no control characters, no text-direction
 * characters (they can make a name read differently from what it is), no characters that act in a shell, URL or header, no leading dots, at most 100 characters, and a lowercase extension.
 * An empty result becomes `file`.
 */
export function cleanFileName(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() ?? '';
  // eslint-disable-next-line no-control-regex
  let clean = base.normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"|?*;&`$'%\\]/g, '').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
  const dot = clean.lastIndexOf('.');
  const stem = dot > 0 ? clean.slice(0, dot) : clean;
  const ext = dot > 0 ? clean.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) : '';
  clean = `${[...stem].slice(0, 100 - (ext ? ext.length + 1 : 0)).join('').trim()}${ext ? `.${ext}` : ''}`;
  return clean === '' || clean.startsWith('.') ? 'file' : clean;
}

/**
 * One CSV cell. Numbers and booleans are written as they are (a negative number is not a formula). A string that a spreadsheet
 * would read as a formula (it starts with =, +, -, @, a tab or a carriage return) gets a leading apostrophe. A cell with a comma,
 * quote or line break is quoted. null and undefined are empty.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows as CSV text with CRLF line ends and a trailing newline. Put a UTF-8 BOM in front for a file Excel should read as UTF-8. */
export function toCsv(rows: readonly (readonly unknown[])[]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + (rows.length ? '\r\n' : '');
}
