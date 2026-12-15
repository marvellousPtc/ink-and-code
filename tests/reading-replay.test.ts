import { PrismaClient } from '@prisma/client';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseReplay, replayDraft } from '../lib/reading-replay';
import { loadReplay, recordReplay } from '../lib/reading-replay-store';
import { persistSynthesisDraft } from '../lib/synthesis-store';
import { findLinkedHighlights } from '../lib/reference-tracking/matching';
import { parseSynthesisInput } from '../lib/synthesis';
import { importPersonalText } from '../lib/personal-reading';

test('replay validation: only explicit stances and bounded reasons', () => {
  const data = { highlightId: 'note_12', requestId: randomUUID(), reason: '  同意  ', stance: 'agree' };
  assert.equal(parseReplay(data).reason, '同意');
  for (const invalid of [
    { stance: 'constructor' },
    { stance: 'abstain' },
    { highlightId: '../' },
    { requestId: 'abc' },
    { reason: '长'.repeat(501) },
  ]) {
    assert.throws(() => parseReplay({ ...data, ...invalid }));
  }
});

test(
  'private replay timeline, retry, attribution, isolation and cascade deletion',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const client = new PrismaClient({ log: [] });
    const rollback = new Error('rollback fixture');
    try {
      await client.$transaction(
        async (tx) => {
          const userId = (await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } })).id;
          const book = await importPersonalText(tx, userId, '写作', '写作是一种练习。\n停下也有意义。');
          const plain = await tx.highlight.create({
            data: { bookId: book.id, userId, text: '停下也有意义。', location: 'text:9' },
          });
          const marked = await tx.highlight.create({
            data: {
              bookId: book.id,
              userId,
              text: '写作是一种练习。',
              note: '每天写一页',
              location: 'text:0',
            },
          });
          const fresh = await loadReplay(tx, userId);
          assert.deepEqual(
            fresh.map((h) => h.id),
            [marked.id, plain.id],
          );
          assert.equal(fresh[1].history.length, 0);
          assert.equal(fresh[1].note, null);
          assert.deepEqual(await loadReplay(tx, 'other', marked.id), []);
          assert.deepEqual(await loadReplay(tx, userId, undefined, 'missing'), []);
          const input = parseReplay({
            highlightId: marked.id,
            requestId: randomUUID(),
            stance: 'agree',
            reason: '习惯让我开始',
          });
          assert.equal(await recordReplay(tx, 'other', input), null);
          const old = await recordReplay(tx, userId, input);
          assert.ok(old);
          assert.equal((await recordReplay(tx, userId, input))?.id, old.id);
          const [again] = await loadReplay(tx, userId, marked.id);
          assert.deepEqual(again.history, [old]);
          const current = await recordReplay(tx, userId, {
            ...input,
            stance: 'unsure',
            requestId: randomUUID(),
            reason: '这周需要休息',
          });
          assert.ok(current);
          const draft = parseSynthesisInput(replayDraft(again, current));
          assert.equal(draft.sources[0].role, 'question');
          const post = await persistSynthesisDraft(draft, userId, randomUUID(), tx);
          const saved = await tx.post.findUniqueOrThrow({ where: { id: post.id } });
          assert.ok(!saved.published);
          assert.deepEqual([...findLinkedHighlights(saved.content)], [marked.id]);
          for (const value of [input.reason, current.reason, marked.text, marked.note!])
            assert.ok(saved.content.includes(value));
          assert.equal((await loadReplay(tx, userId, marked.id))[0].history.length, 2);
          assert.equal(
            (await tx.highlight.findUniqueOrThrow({ where: { id: marked.id } })).note,
            marked.note,
          );
          await tx.highlight.delete({ where: { id: marked.id } });
          assert.equal(await tx.readingReflection.count({ where: { highlightId: marked.id } }), 0);
          assert.equal(await recordReplay(tx, userId, input), null);
          throw rollback;
        },
        { timeout: 15000 },
      );
    } catch (e) {
      if (e !== rollback) throw e;
    } finally {
      await client.$disconnect();
    }
  },
);
