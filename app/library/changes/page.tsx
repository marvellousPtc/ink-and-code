import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Changes from './Changes';

export const metadata = { title: '引用追踪 · Ink&Code' };
export default async function ChangesPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const { book } = await searchParams;
  const bookId = typeof book === 'string' ? book : '';
  const session = await auth();
  if (!session?.user?.id)
    redirect(
      '/login?callbackUrl=' +
        encodeURIComponent('/library/changes' + (bookId ? '?book=' + encodeURIComponent(bookId) : '')),
    );
  return <Changes key={session.user.id + bookId} initial={bookId} />;
}
