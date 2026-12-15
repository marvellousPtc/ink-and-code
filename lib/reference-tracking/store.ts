import { visibleBooks } from '../personal-reading';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  compareReference,
  createDocumentIndex,
  findLinkedHighlights,
  type ReferenceComparison,
} from './matching';
import { ReferenceError, validateExtractedText, htmlToText } from './extract';
type DB = Prisma.TransactionClient;
export type RevisionFile = { text: string; label: string; fileName: string; format: string };
export type ReviewDecision = 'adopt' | 'keep' | 'later';
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const requireVersion = (version: number) => {
  if (!Number.isSafeInteger(version) || version < 1) throw new ReferenceError('无效的版本号');
};
function validFile(file: RevisionFile) {
  return {
    ...file,
    text: validateExtractedText(file.text),
    label: file.label.trim().slice(0, 120) || file.fileName.slice(0, 120),
    fileName: file.fileName.slice(0, 200),
  };
}
async function getOwnedTrack(db: DB, userId: string, id: string) {
  const track = await db.referenceTrack.findFirst({ where: { id, userId } });
  if (!track) throw new ReferenceError('资料追踪不存在', 404);
  return track;
}
async function ownHighlights(db: DB, userId: string, bookId: string) {
  const notes = await db.highlight.findMany({
    where: { userId, bookId },
    orderBy: { createdAt: 'asc' },
    take: 201,
  });
  if (notes.some((n) => n.text.length > 6000))
    throw new ReferenceError('存在超过 6000 字的划线，请拆分后追踪');
  if (notes.length > 200) throw new ReferenceError('这份资料超过 200 条划线，请按章节整理后追踪');
  return notes;
}
async function linkedPosts(db: DB, userId: string) {
  const posts = await db.post.findMany({
    where: { userId, deletedByAdmin: false, content: { contains: '/library/notes/' } },
    select: { id: true, title: true, content: true },
    take: 1001,
  });
  if (posts.length > 1000) throw new ReferenceError('关联稿件超过 1000 篇，本次无法完整检查');
  return posts.map((post) => ({ ...post, links: findLinkedHighlights(post.content) }));
}
export async function getTrackingSources(db: DB, userId: string) {
  const groups = await db.highlight.groupBy({ by: ['bookId'], where: { userId }, _count: { id: true } });
  const books = await db.book.findMany({
    where: { id: { in: groups.map((g) => g.bookId) }, AND: visibleBooks(userId) },
    select: { id: true, title: true, format: true, _count: { select: { chapters: true } } },
  });
  const active = await db.referenceTrack.findMany({
    where: { userId },
    select: { id: true, bookId: true, title: true, version: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
  });
  // Only unresolved items on the current revision belong in the inbox.
  const counts = active.length
    ? await db.referenceRevision.findMany({
        where: { OR: active.map((t) => ({ trackId: t.id, number: t.version })) },
        select: {
          trackId: true,
          _count: {
            select: {
              impacts: {
                where: {
                  OR: [
                    { decision: 'later' },
                    {
                      decision: 'pending',
                      NOT: [
                        { analysis: { path: ['status'], equals: 'unchanged' } },
                        { analysis: { path: ['status'], equals: 'moved' } },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      })
    : [];
  const tracks = active.map((t) => ({
    ...t,
    pending: counts.find((c) => c.trackId === t.id)?._count.impacts ?? 0,
  }));
  return {
    books: books.map((book) => ({
      id: book.id,
      title: book.title,
      format: book.format,
      canUseStored: book._count.chapters > 0,
      notes: groups.find((g) => g.bookId === book.id)!._count.id,
    })),
    tracks,
  };
}
export async function getStoredBaseline(db: DB, userId: string, bookId: string): Promise<RevisionFile> {
  const notes = await ownHighlights(db, userId, bookId);
  if (!notes.length) throw new ReferenceError('请先在这份资料中留下自己的划线');
  const chapters = await db.bookChapter.findMany({
    where: { bookId, book: visibleBooks(userId) },
    select: { html: true },
    orderBy: { chapterIndex: 'asc' },
    take: 2001,
  });
  if (!chapters.length || chapters.length > 2000) throw new ReferenceError('请导入原版文件建立对照基准');
  const text = validateExtractedText(chapters.map((c) => htmlToText(c.html)).join('\n'));
  return { text, label: '原版资料', fileName: '阅读器已解析正文', format: 'txt' };
}
export async function createTrack(db: DB, userId: string, bookId: string, raw: RevisionFile) {
  const file = validFile(raw),
    notes = await ownHighlights(db, userId, bookId);
  if (!notes.length) throw new ReferenceError('请先在这份资料中留下自己的划线');
  const existing = await db.referenceTrack.findUnique({ where: { userId_bookId: { userId, bookId } } });
  if (existing) return existing;
  const book = await db.book.findUnique({ where: { id: bookId, AND: visibleBooks(userId) }, select: { title: true } });
  if (!book) throw new ReferenceError('资料不存在', 404);
  const index = createDocumentIndex(file.text);
  if (
    !notes.some(
      (n) => !['baseline_missing', 'ambiguous'].includes(compareReference(index, index, n.text).status),
    )
  )
    throw new ReferenceError('原版文件没有可唯一定位的划线，请确认选择了正确的原版资料');
  if ((await db.referenceTrack.count({ where: { userId } })) >= 100)
    throw new ReferenceError('最多追踪 100 份资料');
  const track = await db.referenceTrack.create({ data: { userId, bookId, title: book.title } });
  await db.referenceRevision.create({
    data: { ...file, trackId: track.id, number: 1, digest: digest(file.text), requestId: 'baseline' },
  });
  await db.referenceAnchor.createMany({
    data: notes.map((n) => ({
      trackId: track.id,
      highlightId: n.id,
      originalQuote: n.text,
      originalNote: n.note,
      quote: n.text,
      baselineNumber: 1,
    })),
  });
  return track;
}
export async function importRevision(
  db: DB,
  userId: string,
  trackId: string,
  expectedVersion: number,
  requestId: string,
  raw: RevisionFile,
) {
  requireVersion(expectedVersion);
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new ReferenceError('无效的请求标识');
  const file = validFile(raw),
    hash = digest(file.text);
  await getOwnedTrack(db, userId, trackId);
  const findRetry = () =>
    db.referenceRevision.findUnique({ where: { trackId_requestId: { trackId, requestId } } });
  const retry = await findRetry();
  if (retry) {
    if (retry.digest !== hash) throw new ReferenceError('保存标识与文件不一致，请重新导入', 409);
    return retry;
  }
  if (expectedVersion >= 50) throw new ReferenceError('单份资料最多保留 50 个版本');
  // Lock the owner-scoped track before reading anchors. Concurrent import/review cannot race.
  const locked = await db.referenceTrack.updateMany({
    where: { id: trackId, userId, version: expectedVersion },
    data: { version: { increment: 1 } },
  });
  if (!locked.count) {
    const done = await findRetry();
    if (done && done.digest === hash) return done;
    throw new ReferenceError('资料已有更新，请刷新后重试', 409);
  }
  const track = await getOwnedTrack(db, userId, trackId);
  const previous = await db.referenceRevision.findUniqueOrThrow({
    where: { trackId_number: { trackId, number: expectedVersion } },
  });
  if (previous.digest === hash) throw new ReferenceError('新版文字与当前版本相同，无需重复导入');
  const notes = await ownHighlights(db, userId, track.bookId);
  const existing = await db.referenceAnchor.findMany({ where: { trackId }, select: { highlightId: true } });
  const known = new Set(existing.map((a) => a.highlightId));
  const additions = notes.filter((n) => !known.has(n.id));
  if (existing.length + additions.length > 200) throw new ReferenceError('这份资料累计引用超过 200 条');
  if (additions.length)
    await db.referenceAnchor.createMany({
      data: additions.map((n) => ({
        trackId,
        highlightId: n.id,
        originalQuote: n.text,
        originalNote: n.note,
        quote: n.text,
        baselineNumber: 1,
      })),
    });
  const anchors = await db.referenceAnchor.findMany({ where: { trackId } });
  const baselines = await db.referenceRevision.findMany({
    where: { trackId, number: { in: [...new Set(anchors.map((a) => a.baselineNumber))] } },
    select: { number: true, text: true },
  });
  const indices = new Map(baselines.map((b) => [b.number, createDocumentIndex(b.text)]));
  const next = createDocumentIndex(file.text);
  const posts = await linkedPosts(db, userId);
  const revision = await db.referenceRevision.create({
    data: { ...file, trackId, number: expectedVersion + 1, digest: hash, requestId },
  });
  for (const anchor of anchors) {
    const baseline = indices.get(anchor.baselineNumber);
    if (!baseline) throw new ReferenceError('历史版本缺失，请联系维护者', 500);
    const analysis = compareReference(baseline, next, anchor.quote);
    await db.referenceImpact.create({
      data: {
        revisionId: revision.id,
        anchorId: anchor.id,
        fromNumber: anchor.baselineNumber,
        analysis: analysis as unknown as Prisma.InputJsonValue,
        noteSnapshot: notes.find((n) => n.id === anchor.highlightId)?.note ?? anchor.originalNote,
        postSnapshots: posts
          .filter((p) => p.links.has(anchor.highlightId))
          .map((p) => ({ id: p.id, title: p.title })),
      },
    });
  }
  return revision;
}
export async function getTrackDetail(db: DB, userId: string, trackId: string, number?: number) {
  const track = await getOwnedTrack(db, userId, trackId);
  if (number !== undefined) requireVersion(number);
  const versions = await db.referenceRevision.findMany({
    where: { trackId },
    select: { number: true, label: true, fileName: true, format: true, createdAt: true },
    orderBy: { number: 'desc' },
  });
  const revision = await db.referenceRevision.findUnique({
    where: { trackId_number: { trackId, number: number ?? track.version } },
    select: { id: true, number: true, label: true, fileName: true, format: true, createdAt: true },
  });
  if (!revision) throw new ReferenceError('版本不存在', 404);
  const impacts = await db.referenceImpact.findMany({
    where: { revisionId: revision.id },
    include: { anchor: true, reviews: { orderBy: { createdAt: 'desc' } } },
    orderBy: { id: 'asc' },
  });
  const posts = await linkedPosts(db, userId);
  const liveNotes = await db.highlight.findMany({
    where: { userId, id: { in: impacts.map((i) => i.anchor.highlightId) } },
    select: { id: true },
  });
  const noteIds = new Set(liveNotes.map((n) => n.id));
  return {
    track,
    versions,
    revision,
    impacts: impacts.map((impact) => {
      const snapshots = impact.postSnapshots as { id: string; title: string }[];
      const linked = posts.filter((p) => p.links.has(impact.anchor.highlightId));
      const merged = new Map(
        snapshots.map((p) => [
          p.id,
          { ...p, available: posts.some((now) => now.id === p.id), linked: false },
        ]),
      );
      for (const p of linked) merged.set(p.id, { id: p.id, title: p.title, available: true, linked: true });
      return {
        id: impact.id,
        anchorId: impact.anchorId,
        highlightId: impact.anchor.highlightId,
        noteAvailable: noteIds.has(impact.anchor.highlightId),
        originalQuote: impact.anchor.originalQuote,
        noteSnapshot: impact.noteSnapshot,
        fromNumber: impact.fromNumber,
        analysis: impact.analysis as unknown as ReferenceComparison,
        posts: [...merged.values()],
        decision: impact.decision,
        reviewVersion: impact.reviewVersion,
        reviews: impact.reviews.map((r) => ({
          id: r.id,
          decision: r.decision,
          comment: r.comment,
          createdAt: r.createdAt,
        })),
      };
    }),
  };
}
export async function reviewImpact(
  db: DB,
  userId: string,
  impactId: string,
  expectedVersion: number,
  expectedReviewVersion: number,
  decision: ReviewDecision,
  comment: string,
) {
  requireVersion(expectedVersion);
  if (
    !['adopt', 'keep', 'later'].includes(decision) ||
    typeof comment !== 'string' ||
    comment.length > 3000 ||
    !Number.isSafeInteger(expectedReviewVersion) ||
    expectedReviewVersion < 0
  )
    throw new ReferenceError('无效的复核内容');
  const impact = await db.referenceImpact.findFirst({
    where: { id: impactId, revision: { track: { userId } } },
    include: { revision: true, anchor: true },
  });
  if (!impact) throw new ReferenceError('复核项不存在', 404);
  if (impact.revision.number !== expectedVersion)
    throw new ReferenceError('历史版本只读，请在最新版本复核', 409);
  const locked = await db.referenceTrack.updateMany({
    where: { id: impact.revision.trackId, userId, version: expectedVersion },
    data: { updatedAt: new Date() },
  });
  if (!locked.count) throw new ReferenceError('资料已有新版本，请刷新后复核', 409);
  const updated = await db.referenceImpact.updateMany({
    where: { id: impactId, reviewVersion: expectedReviewVersion },
    data: { decision, reviewVersion: { increment: 1 } },
  });
  if (!updated.count) throw new ReferenceError('这条引用已被复核，请刷新查看最新记录', 409);
  const analysis = impact.analysis as unknown as ReferenceComparison;
  if (decision === 'adopt') {
    if (!analysis.candidateQuote || ['ambiguous', 'unlocated', 'baseline_missing'].includes(analysis.status))
      throw new ReferenceError('无法确定新版位置，请保留旧版依据或暂后处理');
    await db.referenceAnchor.update({
      where: { id: impact.anchorId },
      data: { quote: analysis.candidateQuote, baselineNumber: impact.revision.number },
    });
  }
  if (decision === 'keep' || decision === 'later')
    await db.referenceAnchor.update({
      where: { id: impact.anchorId },
      data: { quote: analysis.quote, baselineNumber: impact.fromNumber },
    });
  await db.referenceReview.create({ data: { impactId, decision, comment: comment.trim() } });
  return { id: impactId };
}
