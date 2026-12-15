import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Notes from './Notes';
export const metadata = { title: '我的笔记 · Ink&Code' };
export default async function NotesPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const { book } = await searchParams;
  const id = typeof book === 'string' ? book : '';
  const session = await auth();
  if (!session?.user?.id)
    redirect(
      '/login?callbackUrl=' +
        encodeURIComponent('/library/notes' + (id ? '?book=' + encodeURIComponent(id) : '')),
    );
  return <Notes userId={session.user.id} book={id} key={session.user.id + id} />;
}
