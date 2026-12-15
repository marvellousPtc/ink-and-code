import { visibleBooks } from './personal-reading';
import type { Prisma } from '@prisma/client';
import { buildNoteDraft, buildSynthesisDraft, type SynthesisInput } from './synthesis';

export async function persistSynthesisDraft(
  input: SynthesisInput,
  userId: string,
  requestId: string,
  db: Pick<Prisma.TransactionClient, 'highlight' | 'post'>,
) {
  const slug = `viewpoint-${requestId}`;
  // A completed save must be recoverable even if its sources are later removed.
  const existing = await db.post.findUnique({
    where: { userId_slug: { userId, slug } },
    select: { id: true },
  });
  if (existing) return existing;
  const sources = await db.highlight.findMany({
    where: { userId, book: visibleBooks(userId), id: { in: input.sources.map((source) => source.id) } },
    include: { book: { select: { title: true } } },
  });
  const draft = buildSynthesisDraft(input, sources, userId);
  return db.post.upsert({
    where: { userId_slug: { userId, slug } },
    create: { ...draft, userId, slug },
    update: {},
    select: { id: true },
  });
}

// Re-opening from a note resumes the same draft, preserving all editor changes.
export async function draftFromNote(
  db: Pick<Prisma.TransactionClient, 'highlight' | 'post'>,
  userId: string,
  noteId: string,
) {
  const source = await db.highlight.findFirst({
    where: { id: noteId, userId, book: visibleBooks(userId) },
    include: { book: { select: { title: true } } },
  });
  if (!source) return null;
  const slug = 'from-note-' + source.id;
  return db.post.upsert({
    where: { userId_slug: { userId, slug } },
    create: { ...buildNoteDraft(source), userId, slug },
    update: {},
    select: { id: true },
  });
}
