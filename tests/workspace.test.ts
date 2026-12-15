import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { draftMarkdown } from '../lib/draft-markdown';
import { citationNodes } from '../lib/synthesis';
import { diffSpans, findLinkedHighlights } from '../lib/reference-tracking/matching';
import { visibleBooks, importPersonalText } from '../lib/personal-reading';
import { getStoredBaseline, createTrack } from '../lib/reference-tracking/store';
import { htmlToText } from '../lib/reference-tracking/extract';

test('display differences highlight whole numeric values without changing other text', () => {
  for (const [before, after] of [
    ['30', '10'],
    ['110', '100'],
    ['15', '150'],
  ]) {
    const diff = diffSpans('等待 ' + before + ' 秒', '等待 ' + after + ' 秒', true);
    assert.equal(
      diff.before
        .filter((s) => s.changed)
        .map((s) => s.text)
        .join(''),
      before,
    );
    assert.equal(
      diff.after
        .filter((s) => s.changed)
        .map((s) => s.text)
        .join(''),
      after,
    );
  }
});
test('an inserted citation stays discoverable and exports a clickable, absolute source', () => {
  const doc = JSON.stringify({
    type: 'doc',
    content: citationNodes({ id: 'note-1', text: '第一行\n第二行', book: { title: '开发指南 · V2' } }),
  });
  assert.deepEqual([...findLinkedHighlights(doc)], ['note-1']);
  const md = draftMarkdown('草稿', doc, 'https://example.invalid');
  assert.ok(md.includes('> 第一行  \n> 第二行'));
  assert.ok(md.includes('[开发指南 · V2 · 回看笔记](https://example.invalid/library/notes/note-1)'));
  assert.equal(draftMarkdown('旧文', '正文', ''), '# 旧文\n\n正文\n');
});
test(
  'personal documents are owner-only, with safe text, stable baselines and separate deletion',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient({ log: [] });
    const rollback = new Error('rollback');
    try {
      await db.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
        const raw = '使用 <code> 表示标签 & 示例\n默认等待 30 秒，再发起重试。';
        const doc = await importPersonalText(tx, user.id, '测试导入', raw);
        for (const viewer of [null, 'other', user.id]) {
          const count = await tx.book.count({ where: { id: doc.id, AND: visibleBooks(viewer) } });
          assert.equal(count, viewer === user.id ? 1 : 0);
        }
        const chapter = await tx.bookChapter.findFirstOrThrow({ where: { bookId: doc.id } });
        assert.ok(!chapter.html.includes('<code>'));
        assert.equal(htmlToText(chapter.html), raw);
        await tx.highlight.create({
          data: { userId: user.id, bookId: doc.id, text: '默认等待 30 秒，再发起重试。', location: 'text:0' },
        });
        await assert.rejects(getStoredBaseline(tx, 'other', doc.id));
        const baseline = await getStoredBaseline(tx, user.id, doc.id);
        assert.equal(baseline.text, raw);
        const track = await createTrack(tx, user.id, doc.id, baseline);
        await tx.book.delete({ where: { id: doc.id } });
        assert.equal(await tx.referenceRevision.count({ where: { trackId: track.id } }), 1);
        await tx.referenceTrack.delete({ where: { id: track.id } });
        assert.equal(await tx.referenceRevision.count({ where: { trackId: track.id } }), 0);
        throw rollback;
      });
    } catch (e) {
      if (e !== rollback) throw e;
    } finally {
      await db.$disconnect();
    }
  },
);
