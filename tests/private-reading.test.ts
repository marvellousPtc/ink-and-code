import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { privateImport, savePrivateImport } from '../lib/private-import';
import { readerBook, visibleBooks } from '../lib/personal-reading';
import { updateTrial } from '../lib/trial-orders';

function form(name: string, contents: string) {
  const f = new FormData();
  f.set('title', '我的阅读');
  f.set('file', new File([contents], name));
  return f;
}

// One blank page, including a real cross-reference table.
function pdf() {
  let body = '%PDF-1.4\n';
  const objects = [
    '/Type /Catalog /Pages 2 0 R',
    '/Type /Pages /Count 1 /Kids [3 0 R]',
    '/Type /Page /Parent 2 0 R /MediaBox [0 0 300 400]',
  ];
  let xref = 'xref\n0 4\n0000000000 65535 f \n';
  objects.forEach((item, i) => {
    xref += String(body.length).padStart(10, '0') + ' 00000 n \n';
    body += String(i + 1) + ' 0 obj\n<< ' + item + ' >>\nendobj\n';
  });
  return body + xref + 'trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n' + body.length + '\n%%EOF\n';
}

test('private import accepts a PDF and rejects unsupported, damaged, protected and oversized files', async () => {
  const sample = pdf();
  const doc = await privateImport(form('sample.PDF', sample));
  assert.equal(doc.format, 'pdf');
  assert.equal(doc.pdf?.toString(), sample);
  await assert.rejects(privateImport(form('broken.pdf', 'invalid')), /无法识别/);
  await assert.rejects(privateImport(form('truncated.pdf', sample.slice(0, -18))), /无法识别/);
  await assert.rejects(
    privateImport(form('invalid.pdf', sample.replace(/startxref\n\d+/, 'startxref\n999999'))),
    /无法识别/,
  );
  await assert.rejects(
    privateImport(form('protected.pdf', sample.replace('/Root', '/Encrypt 4 0 R /Root'))),
    /加密/,
  );
  await assert.rejects(privateImport(form('huge.txt', 'x'.repeat(8 * 1024 * 1024 + 1))), /8 MB/);
  await assert.rejects(privateImport(form('none.txt', '')), /非空/);
  await assert.rejects(privateImport(form('exe.exe', 'not a document')));
  const text = await privateImport(form('page.html', '<p>正文</p><script>untrusted()</script>'));
  assert.equal(text.text, '正文');
});

test('reader responses omit storage addresses even for legacy books', () => {
  const doc = readerBook({
    id: 'legacy',
    originalUrl: 'https://storage.invalid/a',
    readableUrl: 'https://storage.invalid/r.epub',
    cover: 'https://storage.invalid/cover',
  });
  assert.equal(JSON.stringify(doc).includes('storage.invalid'), false);
  assert.equal(doc.cover, null);
  assert.equal(doc.originalUrl, '');
});

test(
  'private books and progress are scoped to the owner and removed together; import quota is enforced',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient(),
      rollback = new Error('rollback');
    try {
      await assert.rejects(
        db.$transaction(async (tx) => {
          const user = async () => tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
          const a = await user(),
            b = await user();
          const doc = await privateImport(form('example.pdf', pdf()));
          const book = await savePrivateImport(tx, a.id, doc);
          const bookId = book.id;
          const file = await tx.privatePdf.findFirst({ where: { bookId, book: visibleBooks(a.id) } });
          assert.equal(Buffer.from(file!.content).toString(), pdf());
          for (const viewer of [undefined, b.id]) {
            assert.equal(
              await tx.privatePdf.findFirst({ where: { bookId, book: visibleBooks(viewer) } }),
              null,
            );
          }
          await tx.readingProgress.create({
            data: { bookId, userId: a.id, currentLocation: '1', percentage: 100 },
          });
          assert.equal((await tx.book.deleteMany({ where: { id: bookId, userId: b.id } })).count, 0);
          await tx.book.delete({ where: { id: bookId, userId: a.id } });
          assert.equal(await tx.privatePdf.count({ where: { bookId } }), 0);
          assert.equal(await tx.readingProgress.count({ where: { bookId } }), 0);
          await tx.book.createMany({
            data: Array.from({ length: 99 }, () => ({
              userId: a.id,
              title: '资料',
              format: 'txt',
              fileSize: 3,
              originalUrl: '',
              isPrivate: true,
              metadata: { source: 'private-import' },
            })),
          });
          const text = await privateImport(form('page.txt', '春去秋来'));
          const last = await savePrivateImport(tx, a.id, text);
          assert.equal(await tx.bookChapter.count({ where: { bookId: last.id } }), 1);
          assert.equal(await tx.privatePdf.count({ where: { bookId: last.id } }), 0);
          await assert.rejects(savePrivateImport(tx, a.id, doc), /100/);
          assert.ok(await savePrivateImport(tx, b.id, doc));
          throw rollback;
        }),
        (e) => e === rollback,
      );
    } finally {
      await db.$disconnect();
    }
  },
);

test(
  'trial records require consent, use the server offer and remain idempotent and private',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient(),
      rollback = new Error('rollback');
    try {
      await assert.rejects(
        db.$transaction(async (tx) => {
          const user = async () => tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
          const a = await user(),
            b = await user();
          const f = new FormData();
          f.set('plan', 'year');
          f.set('owner', a.id);
          f.set('action', 'confirm');
          f.set('fen', '1');
          assert.equal(await updateTrial(tx, a.id, f), false);
          f.set('agree', 'yes');
          assert.equal(await updateTrial(tx, b.id, f), false);
          f.set('plan', 'invalid');
          assert.equal(await updateTrial(tx, a.id, f), false);
          f.set('plan', 'year');
          for (let i = 0; i < 2; i++) assert.equal(await updateTrial(tx, a.id, f), true);
          const orders = await tx.trialOrder.findMany({ where: { userId: a.id } });
          assert.equal(orders.length, 1);
          assert.equal(orders[0].listFen, 28800);
          assert.equal(orders[0].days, 365);
          f.set('action', 'remove');
          f.set('id', orders[0].id);
          f.set('owner', b.id);
          assert.equal(await updateTrial(tx, b.id, f), false);
          f.set('owner', a.id);
          assert.equal(await updateTrial(tx, a.id, f), true);
          assert.equal(await tx.trialOrder.count({ where: { userId: a.id } }), 0);
          throw rollback;
        }),
        (e) => e === rollback,
      );
    } finally {
      await db.$disconnect();
    }
  },
);
