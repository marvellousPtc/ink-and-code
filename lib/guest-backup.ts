import { validateCreation, type Entry, type Journal, type Volume } from './journal';

const format = 'ink-code/guest-v1';
export function guestBackup({ books, entries }: Journal) {
  return JSON.stringify({ format, books, entries });
}

function check(ok: unknown): asserts ok {
  if (!ok) throw Error('无法识别备份，文件格式或内容不完整。本机数据未更改。');
}

const id = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,100}$/.test(v);
const date = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v));

function volume(b: Volume): Volume {
  check(b && id(b.id) && typeof b.title === 'string' && b.title.trim() && b.title.length <= 120);
  check(typeof b.text === 'string' && b.text.length && b.text.length <= 500000 && b.text.length === b.size);
  check(Number.isInteger(b.at) && b.at >= 0 && b.at <= b.size);
  // Built-in selections use their index as the initial sort key.
  check(date(b.added) || (b.id.startsWith('daily-') && typeof b.added === 'string' && /^\d+$/.test(b.added)));
  check(!b.last ? b.last === '' : date(b.last));
  return { id: b.id, title: b.title, text: b.text, size: b.size, at: b.at, added: b.added, last: b.last };
}

function entry(e: Entry): Entry {
  check(e && date(e.date));
  if (e.kind === 'read') {
    check(
      typeof e.id === 'string' &&
        id(e.bookId) &&
        e.id.startsWith('read:' + e.bookId + ':') &&
        /^\d{4}-\d\d-\d\d$/.test(e.id.slice(6 + e.bookId.length)),
    );
    check(typeof e.body === 'string' && e.body.length <= 120);
    return { id: e.id, date: e.date, kind: e.kind, body: e.body, bookId: e.bookId };
  }
  const value = validateCreation(e);
  check(id(e.id) && value);
  const item: Entry = { ...value, id: e.id, date: e.date };
  if (e.kind === 'quote' && e.bookId !== undefined) {
    check(
      id(e.bookId) &&
        typeof e.offset === 'number' &&
        Number.isInteger(e.offset) &&
        e.offset >= 0 &&
        e.offset <= 500000,
    );
    item.bookId = e.bookId;
    item.offset = e.offset;
  }
  return item;
}

export function parseGuestBackup(raw: string): Journal {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error('请选用从本机备份功能导出的 JSON 文件。');
  }
  check(data?.format === format && Array.isArray(data.books) && Array.isArray(data.entries));
  const books: Volume[] = data.books.map(volume);
  const entries: Entry[] = data.entries.map(entry);
  const byId = new Map(entries.map((e) => [e.id, e]));
  check(byId.size === entries.length && new Set(books.map((b) => b.id)).size === books.length);
  for (const e of entries) {
    if (e.kind === 'reply') check(['note', 'quote', 'link'].includes(byId.get(e.parent!)?.kind ?? ''));
  }
  return { books, entries };
}

// Restore missing items only. The local copy wins, including the current reading position.
export function mergeGuestBackup(local: Journal, incoming: Journal): Journal {
  const bookIds = new Set(local.books.map((b) => b.id));
  const entryIds = new Set(local.entries.map((e) => e.id));
  return {
    books: [...local.books, ...incoming.books.filter((b) => !bookIds.has(b.id))],
    entries: [...local.entries, ...incoming.entries.filter((e) => !entryIds.has(e.id))].sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
  };
}
