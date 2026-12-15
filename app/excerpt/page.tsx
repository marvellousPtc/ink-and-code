import { auth } from '@/lib/auth';
import NoteComposer from './NoteComposer';

export const metadata = { title: '写下读后感 — Ink&Code' };

export default async function ExcerptPage({
  searchParams,
}: {
  searchParams: Promise<{ read?: string; resume?: string }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  const reading = params.read === 'story' ? 'story' : 'attention';
  const resume = params.resume === 'note';
  return (
    <NoteComposer
      key={[reading, resume, session?.user?.id].join('-')}
      signedIn={!!session?.user?.id}
      reading={reading}
      resume={resume}
    />
  );
}
