import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { noteText, parseFirstNote, readings } from '../lib/first-note';
import { stories } from '../lib/story';
import { saveFirstNote } from '../lib/first-note-store';
import { loadReplay } from '../lib/reading-replay-store';
import { visibleBooks } from '../lib/personal-reading';
import { draftFromNote } from '../lib/synthesis-store';
import { findLinkedHighlights } from '../lib/reference-tracking/matching';
import { getStoredBaseline } from '../lib/reference-tracking/store';

const sample = { reading: 'attention', line: 1, thought: '今晚我想出门散步。' } as const;
test('trial accepts only real excerpts and a personal thought, not a supplied source or reader data', () => {
  for (const bad of [null, [], {}, '10', 0]) assert.equal(parseFirstNote(bad), null);
  for (const diff of [
    { reading: 'constructor' },
    { reading: 'other' },
    { line: -1 },
    { line: 3 },
    { line: 1.5 },
    { line: '0' },
    { thought: '   ' },
    { thought: 'a'.repeat(501) },
    { thought: '\0' },
    { thought: null },
  ]) {
    assert.equal(parseFirstNote({ ...sample, ...diff }), null);
  }
  assert.deepEqual(
    parseFirstNote({
      ...sample,
      thought: '  ' + sample.thought + '  ',
      ticket: 'not for notes',
      key: 'x',
      wishes: 7,
      quote: 'fake',
      title: 'fake',
      userId: 'other',
    }),
    sample,
  );
});
test('every story selection uses the shared original and the copy includes attribution', () => {
  const original = stories.flatMap((s) => [...s.paragraphs, s.message] as string[]);
  for (const reading of ['attention', 'story'] as const) {
    const { title, lines } = readings[reading];
    lines.forEach((quote, line) => {
      if (reading === 'story') assert.ok(original.includes(quote));
      assert.equal(
        noteText({ ...sample, reading, line }),
        sample.thought + '\n\n「' + quote + '」\n——《' + title + '》',
      );
    });
  }
});

test(
  'a private trial can be revisited, used in a draft and tracked without duplicating or exposing it',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient({ log: [] });
    const rollback = new Error('rolled back');
    try {
      await db.$transaction(
        async (tx) => {
          const owner = await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
          const guest = await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
          const id = owner.id;
          const first = await saveFirstNote(tx, id, sample);
          assert.deepEqual(await saveFirstNote(tx, id, sample), first);
          const another = await saveFirstNote(tx, id, { ...sample, line: 0, thought: '另一个想法' });
          assert.equal(another.bookId, first.bookId);
          assert.notEqual(another.id, first.id);
          const story = await saveFirstNote(tx, id, { ...sample, reading: 'story' });
          assert.notEqual(story.bookId, first.bookId);
          assert.equal(await tx.highlight.count({ where: { userId: id } }), 3);
          assert.equal(await tx.book.count({ where: { userId: id } }), 2);
          for (const viewer of [null, guest.id])
            assert.equal(await tx.book.count({ where: { id: first.bookId, AND: visibleBooks(viewer) } }), 0);
          const other = await saveFirstNote(tx, guest.id, sample);
          assert.notEqual(other.bookId, first.bookId);
          assert.notEqual(other.id, first.id);
          assert.equal(await draftFromNote(tx, guest.id, first.id), null);
          assert.deepEqual(await loadReplay(tx, guest.id, first.id), []);
          const [replay] = await loadReplay(tx, id, first.id);
          assert.equal(replay.note, sample.thought);
          assert.equal(replay.quote, readings.attention.lines[1]);
          assert.equal(replay.title, readings.attention.title);
          const original = await getStoredBaseline(tx, id, first.bookId);
          assert.equal(original.text, readings.attention.lines.join('\n'));
          const highlight = await tx.highlight.findUniqueOrThrow({ where: { id: first.id } });
          assert.equal(highlight.location, 'text:' + original.text.indexOf(replay.quote));
          const draft = await draftFromNote(tx, id, first.id);
          assert.ok(draft);
          const doc = await tx.post.findUniqueOrThrow({ where: { id: draft.id } });
          assert.equal(doc.userId, id);
          assert.equal(doc.published, false);
          assert.deepEqual([...findLinkedHighlights(doc.content)], [first.id]);
          assert.equal(JSON.parse(doc.content).content[0].content[0].text, sample.thought);
          assert.ok(doc.content.includes(replay.quote));
          await tx.post.update({ where: { id: doc.id }, data: { title: '我又写了一段' } });
          assert.deepEqual(await draftFromNote(tx, id, first.id), draft);
          assert.equal((await tx.post.findUniqueOrThrow({ where: { id: doc.id } })).title, '我又写了一段');
          assert.equal(await tx.post.count({ where: { userId: id } }), 1);
          throw rollback;
        },
        { timeout: 15000 },
      );
    } catch (err) {
      if (err !== rollback) throw err;
    } finally {
      await db.$disconnect();
    }
  },
);
