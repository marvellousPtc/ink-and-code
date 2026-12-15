import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import SynthesisWorkbench from './SynthesisWorkbench';
export const metadata = { title: '整理观点 · Ink&Code' };
export default async function SynthesisPage({ searchParams }: { searchParams: Promise<{ notes?: string }> }) {
  const { notes } = await searchParams;
  const initial =
    typeof notes === 'string'
      ? [...new Set(notes.split(',').filter((id) => /^[a-zA-Z0-9_-]{1,100}$/.test(id)))].slice(0, 24)
      : [];
  const session = await auth();
  if (!session?.user?.id)
    redirect('/login?callbackUrl=' + encodeURIComponent('/library/synthesis?notes=' + initial.join(',')));
  return (
    <SynthesisWorkbench
      key={session.user.id + initial.join(',')}
      initial={initial}
      userId={session.user.id}
    />
  );
}
