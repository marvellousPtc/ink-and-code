import WriteFromNote from '@/app/components/WriteFromNote';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatJudgment } from '@/lib/reading-replay';
import { toJudgment } from '@/lib/reading-replay-store';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
export const metadata = { title: '我的笔记 · Ink&Code' };
export default async function SourceNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(`/library/notes/${id}`)}`);
  const source = await prisma.highlight.findFirst({
    where: { id, userId: session.user.id, book: { userId: session.user.id } },
    include: {
      book: { select: { id: true, title: true, author: true } },
      reflections: {
        orderBy: { createdAt: 'desc' },
        select: { id: true, stance: true, reason: true, createdAt: true },
      },
    },
  });
  if (!source) notFound();
  const anchor = await prisma.referenceAnchor.findFirst({
    where: { highlightId: source.id, track: { userId: session.user.id }, baselineNumber: { gt: 1 } },
    select: { quote: true, baselineNumber: true },
  });
  return (
    <div className="max-w-3xl mx-auto px-6 pt-28 pb-20">
      <Link href="/library/notes" className="inline-flex gap-2 items-center text-muted text-sm">
        <ArrowLeft size={16} />
        我的笔记
      </Link>
      <h1 className="inkHeading mt-10 mb-3 break-words">{source.book.title}</h1>
      <p className="text-muted">{source.book.author}</p>
      <blockquote className="border-l-4 border-[var(--marker)] pl-6 my-10 text-xl leading-loose whitespace-pre-wrap break-words">
        {source.text}
      </blockquote>
      {anchor && (
        <section className="inkPanel p-6 mb-6">
          <h2 className="mb-3 font-medium">已采用的依据 · V{anchor.baselineNumber}</h2>
          <p className="leading-loose whitespace-pre-wrap break-words">{anchor.quote}</p>
        </section>
      )}
      {source.note && (
        <section className="rounded-2xl border border-card-border p-6 mb-8">
          <h2 className="text-sm text-muted mb-4">当时的想法</h2>
          <p className="leading-loose whitespace-pre-wrap break-words">{source.note}</p>
        </section>
      )}
      {!!source.reflections.length && (
        <section className="inkPanel p-6 mb-8">
          <h2 className="font-semibold mb-3">历次判断</h2>
          {source.reflections.map((entry) => (
            <div key={entry.id} className="py-3 border-t border-card-border">
              <time className="text-sm text-muted">
                {entry.createdAt.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}
              </time>
              <p className="mt-1 break-words whitespace-pre-wrap">{formatJudgment(toJudgment(entry))}</p>
            </div>
          ))}
        </section>
      )}
      <div className="rowActions">
        <WriteFromNote noteId={source.id} />
        <Link className="lineButton" href={`/library/read/${source.book.id}?note=${source.id}`}>
          回到原文
          <ArrowUpRight size={16} />
        </Link>
        <Link className="lineButton" href={'/library/notes/replay?note=' + source.id}>
          观点回放
        </Link>
        <Link className="lineButton" href={'/library/synthesis?notes=' + source.id}>
          整理观点
        </Link>
        <Link className="lineButton" href={'/library/changes?book=' + source.book.id}>
          引用追踪
        </Link>
      </div>
    </div>
  );
}
