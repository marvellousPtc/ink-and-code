import { auth } from '@/lib/auth';
import ClippingDesk from '../components/home/ClippingDesk';
import s from '../components/home/home.module.css';
export const metadata = { title: '摘录写作 · Ink&Code' };
export default async function Clips({ searchParams }: { searchParams: Promise<{ resume?: string }> }) {
  const id = (await auth())?.user?.id;
  return (
    <div className={s.home}>
      <ClippingDesk key={id || 'guest'} userId={id} resume={(await searchParams).resume === 'clips'} />
    </div>
  );
}
