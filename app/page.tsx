import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import DailyHome from './components/daily/DailyHome';
import { dayKey } from '@/lib/journal';
export default async function Landing({
  searchParams,
}: {
  searchParams: Promise<{ read?: string; resume?: string }>;
}) {
  const { read, resume } = await searchParams;
  if (read === 'story' || read === 'attention' || resume === 'note')
    redirect(
      '/excerpt?read=' +
        (read === 'story' ? 'story' : 'attention') +
        (resume === 'note' ? '&resume=note' : ''),
    );
  if (resume === 'clips') redirect('/clips?resume=clips#start');
  const id = (await auth())?.user?.id;
  return <DailyHome key={id || 'guest'} userId={id} date={dayKey()} />;
}
