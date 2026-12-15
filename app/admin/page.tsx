import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import WritingDesk from './WritingDesk';

export const metadata = { title: '写博客 · Ink&Code' };
export default async function WritingPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string; bind?: string }>;
}) {
  const { draft, bind } = await searchParams;
  const id = typeof draft === 'string' && /^[\w-]{1,100}$/.test(draft) ? draft : null;
  const session = await auth();
  if (!session?.user?.id)
    redirect(
      '/login?callbackUrl=' +
        encodeURIComponent('/admin' + (id ? '?draft=' + id : bind === '1' ? '?bind=1' : '')),
    );
  return (
    <WritingDesk
      key={session.user.id + (id || '')}
      userId={session.user.id}
      initialId={id}
      bind={bind === '1'}
    />
  );
}
