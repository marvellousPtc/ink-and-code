import type { Prisma } from '@prisma/client';
import { MAX_FILE_BYTES, ReferenceError, extractReferenceText } from './reference-tracking/extract';
import { personalBookData } from './personal-reading';
import { parsePrivateEpub } from './private-epub';

type PrivateDocument = { title: string; format: string } & (
  { pdf: Buffer; text?: never; epub?: never } |
  { text: string; pdf?: never; epub?: never } |
  { epub: ReturnType<typeof parsePrivateEpub>; text?: never; pdf?: never }
);

export async function privateImport(form: FormData): Promise<PrivateDocument> {
  const title = String(form.get('title') || '').trim();
  if (!title || title.includes('\0') || title.length > 120)
    throw new ReferenceError('请输入不超过 120 字的书名');
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) throw new ReferenceError('请选择非空的阅读文件');
  if (file.size > MAX_FILE_BYTES) throw new ReferenceError('文件不能超过 8 MB', 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (/\.epub$/i.test(file.name)) return { title, format: 'epub', epub: parsePrivateEpub(bytes) };
  if (/\.pdf$/i.test(file.name)) {
    const head = bytes.subarray(0, 16).toString('latin1');
    const end = bytes.subarray(-2048).toString('latin1');
    const trailer = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(end);
    const offset = Number(trailer?.[1]);
    // A cross-reference table or an indirect cross-reference stream must exist.
    const xref = bytes.subarray(offset, offset + 80).toString('latin1');
    if (
      !/^%PDF-[12]\.\d/.test(head) ||
      !trailer ||
      !offset ||
      offset >= bytes.length ||
      !/^\s*(xref\b|\d+\s+\d+\s+obj\b)/.test(xref)
    )
      throw new ReferenceError('无法识别 PDF，请检查原文件');
    if (/\/Encrypt\b/.test(bytes.toString('latin1'))) throw new ReferenceError('暂不支持加密 PDF');
    return { title, format: 'pdf', pdf: bytes };
  }
  return { title, ...extractReferenceText(file.name, bytes) };
}

export async function savePrivateImport(
  db: Prisma.TransactionClient,
  userId: string,
  item: Awaited<ReturnType<typeof privateImport>>,
) {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const count = await db.book.count({
    where: { userId, metadata: { path: ['source'], equals: 'private-import' } },
  });
  if (count >= 100) throw new ReferenceError('每个账号最多导入 100 份资料，请先整理书架');
  if (item.epub) {
    const { chapters, styles, toc, totalCharacters, fileSize } = item.epub;
    return db.book.create({
      data: {
        userId, title: item.title, isPrivate: true, format: 'epub', originalUrl: '', fileSize,
        metadata: { source: 'private-import', sourceFormat: 'epub', toc },
        epubStyles: styles, parsedAt: new Date(), totalChapters: chapters.length, totalCharacters,
        chapters: { createMany: { data: chapters } },
      },
      select: { id: true },
    });
  }
  const data = item.pdf
    ? {
        userId,
        isPrivate: true,
        title: item.title,
        format: 'pdf',
        originalUrl: '',
        fileSize: item.pdf.length,
        privatePdf: { create: { content: new Uint8Array(item.pdf) } },
      }
    : personalBookData(userId, item.title, item.text);
  return db.book.create({
    data: { ...data, metadata: { source: 'private-import', sourceFormat: item.format } },
    select: { id: true },
  });
}
