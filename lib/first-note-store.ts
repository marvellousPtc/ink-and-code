import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { readings, type FirstNote } from './first-note';
import { personalBookData } from './personal-reading';

function fingerprint(...parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
}

// Save the original and the highlight in the same transaction. All IDs are
// scoped to the authenticated reader. Retrying a save never overwrites edits.
export async function saveFirstNote(db: Prisma.TransactionClient, userId: string, note: FirstNote) {
  const { title, lines } = readings[note.reading];
  const text = lines[note.line];
  const body = lines.join('\n');
  const bookId = 'sample_' + fingerprint(userId, title, body);
  const id = 'mark_' + fingerprint(bookId, text, note.thought);
  await db.book.upsert({
    where: { id: bookId },
    create: { id: bookId, ...personalBookData(userId, title, body) },
    update: {},
    select: { id: true },
  });
  return db.highlight.upsert({
    where: { id },
    create: {
      id,
      bookId,
      userId,
      text,
      note: note.thought,
      location: 'text:' + body.indexOf(text),
      color: 'yellow',
    },
    update: {},
    select: { id: true, bookId: true },
  });
}
