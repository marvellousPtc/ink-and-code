import type { Prisma } from '@prisma/client';
import { dayKey, type Journal, type Entry, validateCreation } from './journal';
import { stances, type Stance } from './reading-replay';
import { visibleBooks } from './personal-reading';
type DB = Prisma.TransactionClient;

export function logReading(db: DB, userId: string, bookId: string) {
  const requestId = 'reading:' + dayKey() + ':' + bookId;
  return db.journalEntry.upsert({
    where: { userId_requestId: { userId, requestId } },
    create: { userId, kind: 'read', body: '', bookId, requestId },
    update: {},
    select: { id: true },
  });
}

export async function getJournal(db: DB, userId: string): Promise<Journal> {
  const visible = visibleBooks(userId);
  const [books, marks, items, posts] = await Promise.all([
    db.book.findMany({
      where: visible,
      select: {
        id: true,
        title: true,
        isPrivate: true,
        format: true,
        totalCharacters: true,
        createdAt: true,
        progress: {
          where: { userId },
          select: { percentage: true, currentLocation: true, lastReadAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.highlight.findMany({
      where: { userId, book: visible },
      select: {
        id: true,
        createdAt: true,
        note: true,
        text: true,
        location: true,
        bookId: true,
        book: { select: { title: true } },
        reflections: { select: { id: true, reason: true, stance: true, createdAt: true } },
      },
    }),
    db.journalEntry.findMany({
      where: { userId },
      select: {
        id: true,
        kind: true,
        source: true,
        body: true,
        quote: true,
        url: true,
        parentId: true,
        highlightId: true,
        bookId: true,
        createdAt: true,
      },
    }),
    db.post.findMany({
      where: { userId, deletedByAdmin: false },
      select: { id: true, title: true, createdAt: true, published: true },
    }),
  ]);
  const titles = new Map(books.map((b) => [b.id, b.title]));
  const entries: Entry[] = [];
  const markIds = new Set(marks.map((m) => m.id));
  for (const row of items) {
    if (row.highlightId && !markIds.has(row.highlightId)) continue;
    if (row.bookId && !titles.has(row.bookId)) continue;
    entries.push({
      id: row.id,
      kind: row.kind as Entry['kind'],
      body: row.bookId ? titles.get(row.bookId)! : row.body,
      date: row.createdAt.toISOString(),
      source: row.source ?? undefined,
      quote: row.quote ?? undefined,
      url: row.url ?? undefined,
      bookId: row.bookId ?? undefined,
      parent: row.highlightId ? 'h-' + row.highlightId : (row.parentId ?? undefined),
    });
  }
  for (const m of marks) {
    const id = 'h-' + m.id;
    entries.push({
      id,
      kind: 'quote',
      body: m.note || '',
      quote: m.text,
      source: m.book.title,
      bookId: m.bookId,
      offset: m.location.startsWith('text:') ? Number(m.location.slice(5)) : undefined,
      date: m.createdAt.toISOString(),
    });
    for (const r of m.reflections)
      entries.push({
        id: 'r-' + r.id,
        kind: 'reply',
        parent: id,
        body: [stances[r.stance as Stance], r.reason].filter(Boolean).join(' · '),
        date: r.createdAt.toISOString(),
      });
  }
  for (const p of posts)
    entries.push({
      id: 'p-' + p.id,
      kind: 'draft',
      body: p.title || '未命名文稿',
      source: '私人文稿',
      date: p.createdAt.toISOString(),
    });
  const logged = new Set(entries.filter((e) => e.kind === 'read').map((e) => e.bookId));
  const volumes = books.map((b) => {
    const p = b.progress[0],
      size = b.totalCharacters || 10000;
    if (p && !logged.has(b.id))
      entries.push({
        id: 'last-' + b.id,
        kind: 'read',
        body: b.title,
        bookId: b.id,
        date: p.lastReadAt.toISOString(),
      });
    const position = p?.currentLocation || '';
    const offset = /^char:\d+$/.test(position)
      ? Number(position.slice(5))
      : Math.floor((size * (p?.percentage || 0)) / 100);
    return {
      id: b.id,
      title: b.title,
      size,
      at: p?.percentage === 100 ? size : Math.min(size, Math.max(0, offset)),
      last: p?.lastReadAt.toISOString() || '',
      added: b.createdAt.toISOString(),
      native: !b.isPrivate || b.format === 'pdf' || b.format === 'epub' || b.format === 'collection',
      format: b.format,
    };
  });
  return { books: volumes, entries: entries.sort((a, b) => b.date.localeCompare(a.date)) };
}

export async function saveEntry(db: DB, userId: string, input: unknown, requestId: string) {
  const entry = validateCreation(input);
  if (!entry || !/^[-\w]{8,80}$/.test(requestId)) return null;
  const { parent, ...data } = entry;
  let parentId: string | undefined, highlightId: string | undefined;
  if (parent?.startsWith('h-')) {
    highlightId = parent.slice(2);
    if (
      !(await db.highlight.findFirst({
        where: { userId, id: highlightId, book: visibleBooks(userId) },
        select: { id: true },
      }))
    )
      return null;
  } else if (parent) {
    if (
      !(await db.journalEntry.findFirst({
        where: { userId, id: parent, kind: { in: ['note', 'quote', 'link'] } },
        select: { id: true },
      }))
    )
      return null;
    parentId = parent;
  }
  return db.journalEntry.upsert({
    where: { userId_requestId: { userId, requestId } },
    create: { ...data, userId, parentId, highlightId, requestId },
    update: {},
    select: { id: true },
  });
}

export async function writeEntry(db: DB, userId: string, id: string) {
  const item = await db.journalEntry.findFirst({
    where: { userId, id, kind: { in: ['quote', 'note', 'link'] } },
    include: { replies: { where: { userId }, orderBy: { createdAt: 'asc' } } },
  });
  if (!item) return null;
  const lines = [item.quote, item.source, item.body, item.url, ...item.replies.map((r) => r.body)].filter(
    Boolean,
  );
  const content = JSON.stringify({
    type: 'doc',
    content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
  });
  const slug = 'journal-' + id;
  return db.post.upsert({
    where: { userId_slug: { userId, slug } },
    create: {
      userId,
      slug,
      published: false,
      title: Array.from(item.body || item.quote || '随手记')
        .slice(0, 28)
        .join(''),
      content,
    },
    update: {},
    select: { id: true },
  });
}
