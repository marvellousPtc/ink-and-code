import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import JSZip from 'jszip';
import {
  parseFront,
  parseSource,
  postText,
  preview,
  refreshCollection,
  relocate,
  saveCollection,
} from '../lib/collections/store';
import { collectionText, tableOfContents, sample } from '../lib/collections/types';
import { epub, pdf } from '../lib/collections/export';
import { extractReferenceText } from '../lib/reference-tracking/extract';

test('collections strip editor attributes and unsupported media while keeping readable text', () => {
  const doc = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: '桥与路',
            marks: [{ type: 'link', attrs: { href: 'https://private.invalid/notes' } }],
          },
        ],
      },
      { type: 'image', attrs: { src: 'https://private.invalid/file', alt: '插图' } },
      { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: '一页。' }] }] },
    ],
  };
  assert.equal(postText(JSON.stringify(doc)), '桥与路\n〔插图〕\n│ 一页。');
  assert.equal(
    postText('## 标题\n\n[原文](https://private.invalid)\n\n<script>alert(1)</script>'),
    '标题\n原文',
  );
  assert.throws(() => parseSource({ kind: 'other', id: '123' }));
  assert.throws(() => parseFront({ ...sample, title: '  ' }));
  assert.throws(() => parseFront({ ...sample, binding: 'constructor' }));
  assert.deepEqual(Object.keys(parseFront(sample)).sort(), ['author', 'binding', 'description', 'title']);
});

test('reordered blog chapters keep their own notes and never borrow a different essay’s quote', () => {
  const a = { id: 'a', title: '一', body: '春天来了' },
    b = { id: 'b', title: '二', body: '春天来了' };
  const moved = [b, { ...a, body: '今天春天来了' }];
  const convert = relocate([a, b], moved);
  assert.equal(convert('text:2', '春天'), 'text:' + collectionText(moved).lastIndexOf('春天'));
  assert.equal(convert('char:0'), 'char:' + tableOfContents(moved)[1].offset);
  assert.equal(relocate([a, b], [b])('text:2', '春天'), 'detached');
  assert.equal(relocate([a, b], [{ ...a, body: '有春天和春天' }])('text:2', '春天'), 'detached');
});

test('EPUB has a stored mimetype, navigation, escaped XML and readable chapters in order', async () => {
  const file = await epub({
    ...sample,
    title: '我 & 你',
    chapters: [{ ...sample.chapters[0], body: '3 < 4 & 5 > 2' }, ...sample.chapters.slice(1)],
  });
  assert.equal(file.readUInt16LE(8), 0);
  assert.equal(file.subarray(30, 38).toString(), 'mimetype');
  const zip = await JSZip.loadAsync(file, { checkCRC32: true });
  assert.equal(await zip.file('mimetype')!.async('text'), 'application/epub+zip');
  assert.match(await zip.file('OPS/content.opf')!.async('text'), /我 &amp; 你/);
  assert.match(await zip.file('OPS/nav.xhtml')!.async('text'), /part2.xhtml/);
  const text = extractReferenceText('集子.epub', file).text;
  assert.match(text, /3 < 4 & 5 > 2[\s\S]*灯一盏接一盏[\s\S]*第十七页/);
});

test('PDF embeds a Chinese font, a chapter outline and link targets', async () => {
  const file = await pdf(sample);
  assert.equal(file.subarray(0, 5).toString(), '%PDF-');
  const refs = file.toString('latin1');
  assert.match(refs, /\/FontFile2/);
  assert.match(refs, /\/Outlines/);
  assert.match(refs, /\/GoTo/);
  assert.match(refs, /%%EOF\s*$/);
});

test(
  'personal shelf refreshes linked books while keeping fixed copies, privacy and original posts intact',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient();
    const userId = randomUUID(),
      other = randomUUID();
    try {
      await db.user.createMany({
        data: [userId, other].map((id) => ({ id, email: id + '@example.invalid' })),
      });
      const folder = await db.category.create({ data: { userId, slug: 'notes', name: '心情' } });
      const child = await db.category.create({
        data: { userId, slug: 'more', name: '冬天', parentId: folder.id },
      });
      const source = { kind: 'folder' as const, id: folder.id };
      const make = (slug: string, content: string, sortOrder: number, categoryId = folder.id) =>
        db.post.create({ data: { userId, categoryId, title: slug, content, slug, sortOrder } });
      const one = await make('first', '原来的句子', 1);
      const two = await make('second', '别的文章', 2);
      const three = await make('third', 'A &amp; B', 3, child.id);
      await make('blank', '  ', 0);
      const before = await preview(db, userId, source);
      assert.deepEqual(
        before.chapters.map((c) => c.id),
        [three.id, one.id, two.id],
      );
      assert.equal((await preview(db, userId, { kind: 'post', id: one.id })).chapters.length, 1);
      const front = parseFront({ ...sample, title: '我的手记' });
      const save = (sync: boolean) =>
        db.$transaction((tx) => saveCollection(tx, userId, source, front, sync));
      const book = await save(true);
      assert.equal((await save(true)).id, book.id);
      const fixed = await save(false);
      assert.notEqual(book.id, fixed.id);
      const saved = { kind: 'book' as const, id: book.id };
      for (const origin of [source, saved, { kind: 'post' as const, id: one.id }]) {
        await assert.rejects(preview(db, other, origin), { status: 404 });
        await assert.rejects(
          db.$transaction((tx) => saveCollection(tx, other, origin, front, true)),
          { status: 404 },
        );
      }
      assert.equal(await db.book.count({ where: { userId: other } }), 0);
      const offset = collectionText(before.chapters).indexOf('原来的');
      const mark = await db.highlight.create({
        data: { bookId: book.id, userId, text: '原来的句子', location: 'text:' + offset },
      });
      await db.readingProgress.create({
        data: { bookId: book.id, userId, currentLocation: 'char:' + offset },
      });
      await db.post.update({
        where: { id: one.id },
        data: { sortOrder: 4, content: '在前面新加几个字，原来的句子' },
      });
      const refresh = (id: string) => db.$transaction((tx) => refreshCollection(tx, userId, id));
      const result = await refresh(book.id);
      assert.equal(result.book.isPrivate, true);
      assert.equal(result.book.originalUrl, '');
      assert.equal(result.volume.title, front.title);
      assert.deepEqual(
        result.volume.chapters.map((c) => c.id),
        [three.id, two.id, one.id],
      );
      const after = collectionText(result.volume.chapters);
      assert.equal(
        (await db.highlight.findUniqueOrThrow({ where: { id: mark.id } })).location,
        'text:' + after.indexOf('原来的'),
      );
      assert.equal(
        (await db.readingProgress.findFirstOrThrow({ where: { bookId: book.id } })).currentLocation,
        'char:' + after.indexOf('在前面'),
      );
      assert.equal(
        collectionText((await refresh(fixed.id)).volume.chapters),
        collectionText(before.chapters),
      );
      await db.post.updateMany({ where: { userId }, data: { content: '' } });
      const fallback = (await refresh(book.id)).volume;
      assert.equal(fallback.unavailable, true);
      assert.equal(collectionText(fallback.chapters), after);
      await db.book.delete({ where: { id: book.id } });
      assert.equal(await db.post.count({ where: { userId } }), 4);
    } finally {
      await db.user.deleteMany({ where: { id: { in: [userId, other] } } });
      await db.$disconnect();
    }
  },
);
