import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { guestBackup, mergeGuestBackup, parseGuestBackup } from '../lib/guest-backup';
import { samples } from '../lib/journal-samples';
import type { Journal } from '../lib/journal';
import { editFileTitle, emptyFileTitle, titleForFile } from '../lib/import-title';
import { articleVersion } from '../lib/article-version';
import { readingDestinations } from '../lib/reading-destinations';

const date = '2026-12-15T08:00:00.000Z';
const journal: Journal = {
  books: [
    { id: 'book-1', title: '备份', text: '岸边的夜车', size: 5, at: 2, added: date, last: date },
    samples[0],
  ],
  entries: [
    { id: 'reply', date, kind: 'reply', parent: 'mark', body: '后来' },
    {
      id: 'mark',
      date,
      kind: 'quote',
      body: '想法',
      quote: '夜车',
      source: '备份',
      bookId: 'book-1',
      offset: 3,
    },
    { id: 'read:book-1:2026-12-15', date, kind: 'read', body: '备份', bookId: 'book-1' },
    { id: 'link', date, kind: 'link', body: '站点', url: 'https://example.org' },
    { id: 'note', date, kind: 'note', body: '随手记' },
  ],
};

test('guest backup restores text, progress, samples, marks and replies, including books-only and notes-only data', () => {
  for (const source of [
    journal,
    { ...journal, entries: [] },
    { books: [], entries: journal.entries.filter((e) => e.kind !== 'read') },
  ]) {
    assert.deepEqual(parseGuestBackup(guestBackup(source)), source);
  }
});

test('repeated restores keep newer local progress, existing records and missing parent links', () => {
  const incoming = parseGuestBackup(guestBackup(journal));
  const local = { books: [{ ...journal.books[0], at: 5 }], entries: [journal.entries[1]] };
  const merged = mergeGuestBackup(local, incoming);
  assert.equal(merged.books[0].at, 5);
  assert.equal(merged.entries.length, journal.entries.length);
  assert.equal(merged.entries.find((e) => e.id === 'reply')?.parent, 'mark');
  assert.deepEqual(mergeGuestBackup(merged, incoming), merged);
  assert.equal(local.entries.length, 1);
});

test('incomplete or invalid guest backups fail before merge', () => {
  for (const source of [
    'broken',
    '{}',
    guestBackup({ ...journal, books: [{ ...journal.books[0], at: 50 }] }),
    guestBackup({ ...journal, entries: [journal.entries[0]] }),
    guestBackup({ ...journal, entries: [journal.entries[1], journal.entries[1]] }),
    guestBackup({ ...journal, entries: [{ ...journal.entries[3], url: 'javascript:void(0)' }] }),
  ])
    assert.throws(() => parseGuestBackup(source));
});

test('navigation sends guests to demos and signed-in readers to tools', () => {
  const guest = readingDestinations(true),
    account = readingDestinations(false);
  assert.equal(guest.collection, '/#collections');
  assert.match(guest.replay, /demo=replay/);
  assert.match(guest.synthesis, /demo=writing/);
  assert.equal(account.collection, '/admin?bind=1');
  assert.equal(account.synthesis, '/library/synthesis');
  assert.equal(account.replay, '/library/notes/replay');
});

test(
  'a stale draft save cannot overwrite the first save from the same version',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient(),
      rollback = new Error('rollback');
    try {
      await assert.rejects(
        db.$transaction(async (tx) => {
          const user = await tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
          const doc = await tx.post.create({
            data: { title: 'draft', slug: randomUUID(), content: 'v1', userId: user.id },
          });
          const a = articleVersion(doc.id, user.id, doc.updatedAt);
          const b = articleVersion(doc.id, user.id, doc.updatedAt);
          const saved = await tx.post.update({ where: a.where, data: { content: 'v2', updatedAt: a.next } });
          assert.ok(saved.updatedAt > doc.updatedAt);
          await assert.rejects(
            tx.post.update({ where: b.where, data: { content: 'stale', updatedAt: b.next } }),
            { code: 'P2025' },
          );
          const fresh = await tx.post.findUniqueOrThrow({ where: { id: doc.id } });
          assert.equal(fresh.content, 'v2');
          const next = articleVersion(doc.id, user.id, fresh.updatedAt);
          assert.equal(
            (await tx.post.update({ where: next.where, data: { content: 'v3', updatedAt: next.next } }))
              .content,
            'v3',
          );
          throw rollback;
        }),
        (e) => e === rollback,
      );
    } finally {
      await db.$disconnect();
    }
  },
);

test('switching files updates generated titles but respects an explicit title', () => {
  const first = titleForFile(emptyFileTitle, '第一本.txt');
  const second = titleForFile(first, '第二本.修订.md');
  assert.equal(first.value, '第一本');
  assert.equal(second.value, '第二本.修订');
  assert.equal(titleForFile(second).value, '');
  assert.equal(titleForFile(editFileTitle('我的资料'), '第三本.pdf').value, '我的资料');
  assert.equal(titleForFile(editFileTitle(''), '第三本.pdf').value, '第三本');
  assert.equal(titleForFile(first, '长'.repeat(150) + '.txt').value.length, 120);
});
