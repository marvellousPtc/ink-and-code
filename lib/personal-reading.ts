import type { Prisma } from '@prisma/client';
import { htmlToText, validateExtractedText, ReferenceError } from './reference-tracking/extract';

export function visibleBooks(userId?: string | null): Prisma.BookWhereInput {
  // The legacy flag describes the storage layout. Both layouts are owner-only.
  return userId ? { userId } : { id: { in: [] } };
}

export function visibleChapterBooks(userId?: string | null): Prisma.BookWhereInput {
  return {
    AND: visibleBooks(userId),
    OR: [{ isPrivate: false }, { isPrivate: true, format: 'epub', parsedAt: { not: null } }],
  };
}

// The paginated reader fetches the stylesheet once with the chapter metadata.
// Keep it out of the shelf and detail responses, along with storage addresses.
export function readerBook<
  T extends { id: string; originalUrl: string; readableUrl: string | null; cover: string | null; epubStyles?: string | null },
>(
  book: T,
): Omit<T, 'cover' | 'originalUrl' | 'readableUrl' | 'epubStyles'> & {
  cover: null;
  originalUrl: string;
  readableUrl: string | null;
} {
  const proxy = '/api/library/file?id=' + encodeURIComponent(book.id);
  const summary = { ...book };
  delete summary.epubStyles;
  return {
    ...summary,
    cover: null,
    originalUrl: '',
    readableUrl: book.readableUrl
      ? proxy + (book.readableUrl.endsWith('.html') ? '#book.html' : '#book.epub')
      : null,
  };
}

// Personal documents have one text-only chapter. Do not give the file
// proxy an object URL or keep the original uploaded file.
export async function importPersonalText(
  db: Prisma.TransactionClient,
  userId: string,
  title: string,
  raw: string,
) {
  return db.book.create({
    data: personalBookData(userId, title, raw),
    select: { id: true },
  });
}

export function personalBookData(userId: string, title: string, raw: string) {
  if (!title.trim() || title.trim().length > 120) throw new ReferenceError('请输入不超过 120 字的标题');
  const text = validateExtractedText(raw);
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const html = '<p>' + escaped.replaceAll('\n', '</p><p>') + '</p>';
  const charLength = htmlToText(html).length;
  return {
    userId,
    isPrivate: true,
    title: title.trim(),
    format: 'txt',
    originalUrl: '',
    fileSize: Buffer.byteLength(text),
    totalCharacters: charLength,
    totalChapters: 1,
    parsedAt: new Date(),
    chapters: { create: { chapterIndex: 0, charOffset: 0, charLength, html } },
  };
}
