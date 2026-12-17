import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import JSZip from 'jszip';
import { PrismaClient } from '@prisma/client';
import { privateImport, savePrivateImport } from '../lib/private-import';
import { readerBook, visibleChapterBooks } from '../lib/personal-reading';
import { anchorToPage, deserializeAnchor, epubProgress, pageToAnchor, serializeAnchor } from '../lib/reading-anchor';

test('reflow keeps the reading position and percentage even when page counts change', () => {
  const blocks = ['开篇', '雨后', '晴天'].map((snippet, i) => ({
    blockIndex: i, pageInChapter: i, textOffset: 100 * i, textLength: 100, snippet,
  }));
  const narrow = [{ chapterIndex: 0, startPage: 0, pageCount: 3 }];
  const anchor = pageToAnchor(1, narrow, [{ chapterIndex: 0, blocks }])!;
  const saved = deserializeAnchor(serializeAnchor(anchor, 100));
  const wide = [{ chapterIndex: 0, startPage: 0, pageCount: 2 }];
  const reflowed = blocks.map((b) => ({ ...b, pageInChapter: Math.floor(b.blockIndex / 2) }));
  assert.equal(anchorToPage(saved.anchor!, wide, [{ chapterIndex: 0, blocks: reflowed }]), 0);
  const chapter = { charOffset: 0, charLength: 300 };
  assert.equal(epubProgress(saved.anchor, blocks, chapter, 900, 100, false), epubProgress(saved.anchor, reflowed, chapter, 900, 0, false));
  assert.ok(epubProgress(saved.anchor, reflowed, chapter, 900, 0, false) > 10);
  assert.equal(epubProgress(null, [], chapter, 900, 450, false), 50);
  assert.equal(epubProgress(null, [], chapter, 900, 880, true), 100);
});

async function sample(extra = '') {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<container><rootfile full-path="OPS/book.opf"/></container>');
  zip.file('OPS/book.opf', `<package><manifest>
    <item id="two" href="text/part%202.xhtml"/><item id="one" href="text/first.xhtml"/>
    <item id="cover" href="cover.xhtml"/></manifest>
    <spine><itemref idref="cover"/><itemref idref="one"/><itemref idref="two"/></spine></package>`);
  zip.file('OPS/cover.xhtml', '<body><svg><image xlink:href="cover.png"/></svg></body>');
  zip.file('OPS/cover.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a8kAAAAASUVORK5CYII=', 'base64'));
  zip.file('OPS/type.css', 'h1 { text-align: center; } .verse { text-indent: 2em }');
  zip.file('OPS/text/first.xhtml', `<html><head><link href="../type.css" rel="stylesheet"/></head>
    <body><h1>原书章名</h1><p class="verse" onclick="evil()">第一章 <em>强调</em></p>
    <img src="../cover.png" onerror="evil()"/><script>evil()</script>
    <iframe src="https://example.invalid"></iframe><img src="https://example.invalid/a.jpg">
    <span style="font-weight:bold; background:url(https://example.invalid/)">结尾</span>${extra}</body></html>`);
  zip.file('OPS/text/part 2.xhtml', '<h2>下一章</h2><p>第二章</p>');
  const form = new FormData();
  form.set('title', '新导入');
  form.set('file', new File([await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })], 'test.EPUB'));
  return privateImport(form);
}

test('a private EPUB retains its spine, typography, raster artwork and character offsets without active content', async () => {
  const doc = await sample();
  assert.ok(doc.epub);
  const { chapters, styles, toc, totalCharacters } = doc.epub;
  assert.equal(chapters.length, 3);
  assert.match(chapters[0].html, /data:image\/png;base64,/);
  assert.match(chapters[1].html, /<h1>原书章名<\/h1>/);
  assert.match(chapters[1].html, /<em>强调<\/em>/);
  assert.match(chapters[1].html, /data:image\/png;base64,/);
  assert.match(chapters[1].html, /font-weight:\s*bold/);
  assert.match(styles, /text-indent:\s*2em/);
  assert.match(styles, /text-align:\s*center/);
  assert.doesNotMatch(chapters[1].html + styles, /evil|onerror|onclick|script|iframe|example.invalid/i);
  assert.equal(chapters[2].charOffset, chapters[0].charLength + chapters[1].charLength);
  assert.equal(totalCharacters, chapters[2].charOffset + chapters[2].charLength);
  assert.equal(toc[1].title, '原书章名');
  assert.equal(toc[2].offset, chapters[2].charOffset);
  await assert.rejects(sample('字'.repeat(500001)), /50 万字/);
});

test('new EPUBs keep private chapter access while legacy text copies stay separate', {
  skip: process.env.REFERENCE_DB_TEST !== '1',
}, async () => {
  const db = new PrismaClient();
  const input = await sample();
  const rollback = new Error('rollback');
  try {
    await assert.rejects(db.$transaction(async (tx) => {
      const { id: owner } = await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
      const old = await savePrivateImport(tx, owner, { title: input.title, format: 'epub', text: '旧版正文' });
      const book = await savePrivateImport(tx, owner, input);
      const stored = await tx.book.findUniqueOrThrow({ where: { id: book.id } });
      assert.equal(stored.isPrivate, true);
      assert.equal(stored.format, 'epub');
      assert.equal(stored.originalUrl, '');
      assert.equal(stored.readableUrl, null);
      assert.ok(stored.parsedAt && stored.epubStyles);
      assert.ok(!('epubStyles' in readerBook(stored)));
      assert.equal(stored.totalChapters, 3);
      assert.equal((await tx.book.findUniqueOrThrow({ where: { id: old.id } })).format, 'txt');
      for (const user of [undefined, randomUUID(), owner]) {
        const chapters = await tx.bookChapter.findMany({ where: { book: visibleChapterBooks(user) } });
        assert.equal(chapters.length, user === owner ? 3 : 0);
      }
      throw rollback;
    }), (e) => e === rollback);
  } finally {
    await db.$disconnect();
  }
});
