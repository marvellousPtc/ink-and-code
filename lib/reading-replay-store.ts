import type { Prisma } from '@prisma/client';
import { visibleBooks } from './personal-reading';
import type { Judgment, ReplayInput, ReplayCard, Stance } from './reading-replay';

type Store = Pick<Prisma.TransactionClient, 'highlight' | 'readingReflection'>;
const selectJudgment = { id: true, stance: true, reason: true, createdAt: true } as const;
export function toJudgment(row: { id: string; stance: string; reason: string; createdAt: Date }): Judgment {
  return { ...row, stance: row.stance as Stance, createdAt: row.createdAt.toISOString() };
}

export async function loadReplay(
  db: Store,
  userId: string,
  note?: string,
  bookId?: string,
): Promise<ReplayCard[]> {
  const where = {
    userId,
    book: visibleBooks(userId),
    ...(note ? { id: note } : {}),
    ...(bookId ? { bookId } : {}),
  };
  const select = {
    id: true,
    text: true,
    createdAt: true,
    note: true,
    book: { select: { title: true } },
    reflections: {
      orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
      take: 3,
      select: selectJudgment,
    },
  };
  // Prefer passages with something to reveal, then unannotated highlights.
  const hasPast = { OR: [{ note: { not: null }, NOT: { note: '' } }, { reflections: { some: {} } }] };
  const orderBy: Prisma.HighlightOrderByWithRelationInput[] = [
    { reflections: { _count: 'asc' } },
    { createdAt: 'asc' },
    { id: 'asc' },
  ];
  const rows = await db.highlight.findMany({ where: { ...where, ...hasPast }, select, orderBy, take: 10 });
  if (!(note && rows.length)) {
    // Reserve two slots for fresh highlights even with a long review history.
    const fresh = await db.highlight.findMany({
      where: { ...where, NOT: hasPast },
      select,
      orderBy,
      take: Math.max(2, 10 - rows.length),
    });
    rows.splice(10 - fresh.length, fresh.length, ...fresh);
  }
  return rows.map((row) => ({
    id: row.id,
    quote: row.text,
    title: row.book.title,
    note: row.note,
    highlighted: row.createdAt.toISOString(),
    history: row.reflections.map(toJudgment),
  }));
}

export async function recordReplay(db: Store, userId: string, input: ReplayInput) {
  const { highlightId, requestId } = input;
  const owned = await db.highlight.findFirst({
    where: { id: highlightId, userId, book: visibleBooks(userId) },
    select: { id: true },
  });
  if (!owned) return null;
  const entry = await db.readingReflection.upsert({
    where: { highlightId_requestId: { highlightId, requestId } },
    create: input,
    update: {},
    select: selectJudgment,
  });
  return toJudgment(entry);
}
