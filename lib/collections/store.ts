import { createHash } from 'node:crypto';
import type { Prisma, Book } from '@prisma/client';
import type { JSONContent } from '@tiptap/core';
import { marked } from 'marked';
import { htmlToText, ReferenceError as BookError } from '../reference-tracking/extract';
import {
  bindings,
  chapterText,
  collectionText,
  tableOfContents,
  type Chapter,
  type Collection,
  type Front,
  type Source,
} from './types';

type DB = Prisma.TransactionClient;
type Origin = {
  source: 'blog';
  kind: 'folder' | 'post';
  sourceId: string;
  sync: boolean;
  binding: Front['binding'];
  digest: string;
};
const missing = () => new BookError('找不到这份私人文稿或文集', 404);
const maxChapters = 200;
const maxLength = 500000;

export function parseSource(value: unknown): Source {
  const source = value as Source;
  if (
    !source ||
    !['folder', 'post', 'book'].includes(source.kind) ||
    typeof source.id !== 'string' ||
    !/^[-\w]{1,100}$/.test(source.id)
  )
    throw missing();
  return { kind: source.kind, id: source.id };
}
function clean(s: string) {
  return s
    .toWellFormed()
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
    .trim();
}
export function parseFront(value: unknown): Front {
  const front = value as Front;
  if (
    !front ||
    typeof front.title !== 'string' ||
    typeof front.author !== 'string' ||
    typeof front.description !== 'string' ||
    typeof front.binding !== 'string' ||
    !Object.hasOwn(bindings, front.binding)
  )
    throw new BookError('请检查封面信息');
  const title = clean(front.title).replace(/\s+/g, ' '),
    author = clean(front.author).replace(/\s+/g, ' '),
    description = clean(front.description);
  if (!title || title.length > 80 || author.length > 40 || description.length > 400)
    throw new BookError('书名限 80 字，作者限 40 字，简介限 400 字');
  return { title, author, description, binding: front.binding };
}

// Flatten the editor tree without embedding private URLs, tracking marks, or remote media.
function textNode(node: JSONContent): string {
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'image' || node.type === 'resizableImage')
    return node.attrs?.alt ? '〔' + String(node.attrs.alt) + '〕\n' : '';
  const parts = (node.content || []).map(textNode);
  switch (node.type) {
    case 'bulletList':
    case 'orderedList':
      return (
        parts.map((item, i) => (node.type === 'orderedList' ? i + 1 + '. ' : '• ') + item.trim()).join('\n') +
        '\n'
      );
    case 'tableRow':
      return parts.map((p) => p.trim()).join('　') + '\n';
    case 'blockquote':
      return (
        parts
          .join('')
          .trim()
          .split('\n')
          .map((t) => '│ ' + t)
          .join('\n') + '\n'
      );
    case 'paragraph':
    case 'heading':
    case 'codeBlock':
      return parts.join('') + '\n';
    default:
      return parts.join('');
  }
}
export function postText(raw: string) {
  let node: JSONContent | null = null;
  try {
    node = JSON.parse(raw);
  } catch {
    /* Legacy articles are Markdown. */
  }
  return clean(node?.type === 'doc' ? textNode(node) : htmlToText(marked.parse(raw, { async: false })))
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n');
}
export function escapeXml(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
function html(chapter: Chapter) {
  return (
    '<h1>' +
    escapeXml(chapter.title) +
    '</h1><p>' +
    escapeXml(chapter.body).replaceAll('\n', '</p><p>') +
    '</p>'
  );
}
function decode(s: string) {
  return s
    .replaceAll('&apos;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}
function unpack(row: { href: string; html: string }): Chapter {
  const [heading, body] = row.html.slice(4, -4).split('</h1><p>');
  return { id: row.href, title: decode(heading), body: decode(body.replaceAll('</p><p>', '\n')) };
}
async function sourceData(db: DB, userId: string, source: Source) {
  const folders =
    source.kind === 'folder'
      ? await db.category.findMany({
          where: { userId },
          select: { id: true, parentId: true, name: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        })
      : [];
  const title = folders.find((f) => f.id === source.id)?.name;
  if (source.kind === 'folder' && !title) throw missing();
  // Match the editor tree, where subfolders appear above the parent's posts.
  const order = new Map<string, number>(),
    seen = new Set<string>();
  function visit(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    for (const child of folders) if (child.parentId === id) visit(child.id);
    order.set(id, order.size);
  }
  if (source.kind === 'folder') visit(source.id);
  const posts = await db.post.findMany({
    where: {
      userId,
      deletedByAdmin: false,
      ...(source.kind === 'post' ? { id: source.id } : { categoryId: { in: [...order.keys()] } }),
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    select: { id: true, title: true, categoryId: true, content: true },
    take: maxChapters + 1,
  });
  if (source.kind === 'post' && !posts.length) throw missing();
  if (posts.length > maxChapters) throw new BookError('一本文集最多收录 200 篇文章，请分册制作');
  posts.sort((a, b) => (order.get(a.categoryId!) ?? 0) - (order.get(b.categoryId!) ?? 0));
  const chapters: Chapter[] = [];
  let length = 0,
    lines = 0;
  for (const post of posts) {
    const body = postText(post.content);
    if (!body) continue;
    const chapter = { id: post.id, title: clean(post.title).replace(/\s+/g, ' ') || '无标题', body };
    lines += body.split('\n').length;
    if (lines > 15000) throw new BookError('文集最多收录 15000 段，请分册制作');
    length += chapterText(chapter).length + 2;
    if (length - 2 > maxLength) throw new BookError('全书最多 50 万字，请分册制作');
    chapters.push(chapter);
  }
  if (!chapters.length)
    throw new BookError(
      source.kind === 'folder' ? '这个文件夹还没有正文，先写一篇再来。' : '先写一点正文，再来预览。',
      422,
    );
  return { title: (title || chapters[0].title).slice(0, 80), chapters };
}
const digest = (chapters: Chapter[]) => createHash('sha256').update(JSON.stringify(chapters)).digest('hex');
export function originOf(book: Pick<Book, 'metadata' | 'format'>): Origin {
  const m = book.metadata as unknown as Origin;
  if (book.format !== 'collection' || m?.source !== 'blog' || !['folder', 'post'].includes(m.kind))
    throw missing();
  return m;
}
async function existing(db: DB, userId: string, source: Source) {
  return db.book.findFirst({
    where: {
      userId,
      isPrivate: true,
      format: 'collection',
      ...(source.kind === 'book'
        ? { id: source.id }
        : {
            AND: [
              { metadata: { path: ['sourceId'], equals: source.id } },
              { metadata: { path: ['kind'], equals: source.kind } },
              { metadata: { path: ['sync'], equals: true } },
            ],
          }),
    },
  });
}
export async function readSaved(db: DB, userId: string, book: Book): Promise<Collection> {
  if (userId !== book.userId) throw missing();
  const origin = originOf(book);
  const rows = await db.bookChapter.findMany({
    where: { bookId: book.id, book: { userId } },
    orderBy: { chapterIndex: 'asc' },
    select: { href: true, html: true },
  });
  return {
    bookId: book.id,
    title: book.title,
    author: book.author || '',
    description: book.description || '',
    binding: origin.binding,
    sync: origin.sync,
    source: { kind: origin.kind, id: origin.sourceId },
    chapters: rows.map(unpack),
  };
}
export async function preview(db: DB, userId: string, source: Source): Promise<Collection> {
  const book = await existing(db, userId, source);
  if (source.kind === 'book') {
    if (!book) throw missing();
    const saved = await readSaved(db, userId, book);
    if (!saved.sync) return saved;
    try {
      return { ...saved, chapters: (await sourceData(db, userId, saved.source)).chapters };
    } catch (err) {
      if (err instanceof BookError) return { ...saved, unavailable: true };
      throw err;
    }
  }
  const data = await sourceData(db, userId, source);
  const account = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  return {
    source,
    chapters: data.chapters,
    bookId: book?.id,
    sync: true,
    title: book?.title || data.title,
    author: book?.author ?? account?.name?.slice(0, 40) ?? '',
    description: book?.description || '',
    binding: book ? originOf(book).binding : 'navy',
  };
}

// Find each annotation within its original post. Never attach a missing quote to a different chapter.
export function relocate(old: Chapter[], next: Chapter[]) {
  const before = tableOfContents(old);
  const after = new Map(
    tableOfContents(next).map((row, i) => [row.id, { ...row, text: chapterText(next[i]) }]),
  );
  return (location: string, quote?: string) => {
    const match = /^(char|text):(\d+)$/.exec(location);
    if (!match) return location;
    const n = Number(match[2]);
    const from = before.findLast((c) => c.offset <= n);
    const to = from && after.get(from.id);
    if (!from || !to) return quote ? 'detached' : 'char:0';
    let at = Math.min(n - from.offset, to.length - 1);
    if (quote && !to.text.startsWith(quote, at)) {
      at = to.text.indexOf(quote);
      if (at === -1 || to.text.indexOf(quote, at + 1) !== -1) return 'detached';
    }
    return match[1] + ':' + (to.offset + at);
  };
}
async function remap(db: DB, userId: string, book: Book, next: Chapter[]) {
  const old = await readSaved(db, userId, book);
  const move = relocate(old.chapters, next);
  const where = { userId, bookId: book.id };
  const marks = await db.highlight.findMany({ where, select: { id: true, text: true, location: true } });
  for (const mark of marks) {
    const location = move(mark.location, mark.text);
    if (location !== mark.location)
      await db.highlight.update({ where: { id: mark.id, userId }, data: { location } });
  }
  for (const item of await db.bookmark.findMany({ where })) {
    const location = move(item.location);
    if (location !== item.location)
      await db.bookmark.update({ where: { id: item.id, userId }, data: { location } });
  }
  const progress = await db.readingProgress.findFirst({ where });
  if (progress) {
    const size = collectionText(next).length;
    const oldLength = book.totalCharacters || 1;
    const from = progress.currentLocation?.startsWith('char:')
      ? progress.currentLocation
      : 'char:' + Math.min(oldLength - 1, Math.round((progress.percentage * oldLength) / 100));
    const currentLocation = move(from);
    await db.readingProgress.update({
      where: { id: progress.id, userId },
      data: { currentLocation, percentage: Math.min(100, (Number(currentLocation.slice(5)) / size) * 100) },
    });
  }
}
async function write(db: DB, userId: string, volume: Collection, book?: Book | null) {
  const { title, author, description, source, binding, chapters, sync } = volume;
  const metadata = {
    source: 'blog',
    kind: source.kind,
    sourceId: source.id,
    sync,
    binding,
    digest: digest(chapters),
  };
  const toc = tableOfContents(chapters);
  const text = collectionText(chapters);
  const data = {
    title,
    author: author || null,
    description: description || null,
    metadata,
    totalChapters: chapters.length,
    totalCharacters: text.length,
    fileSize: Buffer.byteLength(text),
    parsedAt: new Date(),
  };
  const rows = chapters.map((chapter, i) => ({
    chapterIndex: i,
    href: chapter.id,
    html: html(chapter),
    charOffset: toc[i].offset,
    charLength: toc[i].length,
  }));
  if (book) {
    if (originOf(book).digest === metadata.digest)
      return db.book.update({ where: { id: book.id, userId }, data });
    await remap(db, userId, book, chapters);
    return db.book.update({
      where: { id: book.id, userId },
      data: { ...data, chapters: { deleteMany: {}, create: rows } },
    });
  }
  if ((await db.book.count({ where: { userId, format: 'collection' } })) >= 100)
    throw new BookError('私人书架最多保存 100 本文集');
  return db.book.create({
    data: {
      userId,
      ...data,
      isPrivate: true,
      format: 'collection',
      originalUrl: '',
      chapters: { create: rows },
    },
  });
}
export async function saveCollection(db: DB, userId: string, source: Source, front: Front, sync: boolean) {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const volume = await preview(db, userId, source);
  if (volume.unavailable && sync) throw new BookError('原稿暂不可用，可以保存为固定版本');
  if (source.kind === 'book' && !volume.sync && sync) throw new BookError('固定版本无法跟随原稿更新');
  const target = sync || source.kind === 'book' ? await existing(db, userId, source) : null;
  const result = await write(db, userId, { ...volume, ...parseFront(front), sync }, target);
  return { id: result.id };
}
export async function refreshCollection(db: DB, userId: string, id: string) {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const book = await existing(db, userId, { kind: 'book', id });
  if (!book) throw missing();
  const saved = await readSaved(db, userId, book);
  if (!saved.sync) return { book, volume: saved };
  try {
    const { chapters } = await sourceData(db, userId, saved.source);
    const volume = { ...saved, chapters };
    if (digest(chapters) === originOf(book).digest) return { book, volume };
    return { book: await write(db, userId, volume, book), volume };
  } catch (err) {
    if (err instanceof BookError) return { book, volume: { ...saved, unavailable: true } };
    throw err;
  }
}
