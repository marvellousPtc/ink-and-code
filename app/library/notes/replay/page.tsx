import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Highlighter } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { loadReplay } from '@/lib/reading-replay-store';
import Replay from '@/app/components/Replay';

export const metadata = { title: '观点回放 · Ink&Code' };
export default async function ReplayPage({
  searchParams,
}: {
  searchParams: Promise<{ note?: string; book?: string }>;
}) {
  const { note, book } = await searchParams;
  const safeId = (id: unknown) =>
    typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id) ? id : undefined;
  const noteId = safeId(note);
  const bookId = safeId(book);
  const session = await auth();
  if (!session?.user?.id) {
    const target = '/library/notes/replay' + (noteId ? '?note=' + noteId : bookId ? '?book=' + bookId : '');
    redirect('/login?callbackUrl=' + encodeURIComponent(target));
  }
  const cards = await loadReplay(prisma, session.user.id, noteId, bookId);
  return (
    <div className="desk">
      <div className="pageHead">
        <h1>观点回放</h1>
        <Link className="lineButton" href="/library/notes">
          <ArrowLeft size={16} />
          我的笔记
        </Link>
      </div>
      {cards.length ? (
        <Replay key={cards.map((c) => c.id).join(',')} cards={cards} />
      ) : (
        <div className="inkPanel inkEmpty">
          <Highlighter size={32} />
          <h2>{noteId ? '这条划线已不可用' : '划下一句话，留给以后的自己'}</h2>
          <div className="rowActions">
            <Link className="inkButton" href={bookId ? '/library/read/' + bookId : '/excerpt'}>
              {bookId ? '回到这本书' : '读节选，写下想法'}
            </Link>
            <Link className="lineButton" href="/help?demo=replay#demo">
              试试示例
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
