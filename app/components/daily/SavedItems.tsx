import Link from 'next/link';
import { ArrowUpRight, Bookmark, ChevronRight } from 'lucide-react';
import { dayKey, type Entry } from '@/lib/journal';
import s from '../../library/library.module.css';

export default function SavedItems({ links }: { links: Entry[] }) {
  return (
    <section className={s.links} aria-label="收藏链接列表">
      {links.map((item) => (
        <article key={item.id}>
          <a href={item.url} target="_blank" rel="noreferrer">
            <Bookmark size={17} />
            <span>{item.body}</span>
            <ArrowUpRight size={15} />
          </a>
          <time dateTime={item.date}>{dayKey(item.date)}</time>
          <Link href={'/?entry=' + encodeURIComponent(item.id)}>
            查看记录 <ChevronRight size={15} />
          </Link>
        </article>
      ))}
    </section>
  );
}
