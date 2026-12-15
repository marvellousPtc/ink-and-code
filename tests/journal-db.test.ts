import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { saveEntry, writeEntry, logReading, getJournal } from '../lib/journal-store';
import { importPersonalText } from '../lib/personal-reading';
test(
  'private journals combine highlights, reading days and writing without cross-account references',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient();
    const rollback = new Error('rollback');
    try {
      await db.$transaction(async (tx) => {
        const add = () => tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
        const a = await add(),
          b = await add();
        const body = { kind: 'note', body: '不公开' };
        const id = randomUUID(),
          saved = await saveEntry(tx, a.id, body, id);
        assert.ok(saved);
        assert.deepEqual(await saveEntry(tx, a.id, body, id), saved);
        const answer = { kind: 'reply', parent: saved.id, body: '后来' };
        assert.equal(await saveEntry(tx, b.id, answer, randomUUID()), null);
        assert.equal(await writeEntry(tx, b.id, saved.id), null);
        assert.ok(await saveEntry(tx, a.id, answer, randomUUID()));
        const draft = await writeEntry(tx, a.id, saved.id);
        assert.ok(draft);
        assert.equal((await tx.post.findUniqueOrThrow({ where: { id: draft.id } })).published, false);
        const book = await importPersonalText(tx, a.id, '读一本书', '这里有许多文字');
        await logReading(tx, a.id, book.id);
        await logReading(tx, a.id, book.id);
        const h = await tx.highlight.create({
          data: { bookId: book.id, userId: a.id, location: 'text:0', text: '这里' },
        });
        assert.equal(await saveEntry(tx, b.id, { ...answer, parent: 'h-' + h.id }, randomUUID()), null);
        assert.ok(await saveEntry(tx, a.id, { ...answer, parent: 'h-' + h.id }, randomUUID()));
        assert.equal((await getJournal(tx, a.id)).entries.length, 6);
        assert.deepEqual(await getJournal(tx, b.id), { entries: [], books: [] });
        await tx.journalEntry.delete({ where: { id: saved.id } });
        assert.equal((await getJournal(tx, a.id)).entries.length, 4);
        throw rollback;
      });
    } catch (e) {
      if (e !== rollback) throw e;
    } finally {
      await db.$disconnect();
    }
  },
);
