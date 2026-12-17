import Link from 'next/link';
import { BookOpen, Check, Trash2 } from 'lucide-react';
import type { Book } from '@/lib/hooks/use-library';
import type { Volume } from '@/lib/journal';
import type { Binding as Cloth } from '@/lib/collections/types';
import Binding from '../components/collection/Binding';
import s from './library.module.css';

export type ShelfBook = Pick<Book, 'id' | 'title' | 'author' | 'createdAt' | 'format' | 'metadata'> & {
  href: string;
  percentage?: number;
};

export function accountBook(book: Book): ShelfBook {
  return {
    ...book,
    href: '/library/read/' + encodeURIComponent(book.id),
    percentage: book.progress?.percentage,
  };
}

export function localBook(book: Volume): ShelfBook {
  return {
    id: book.id,
    title: book.title,
    author: null,
    createdAt: book.added,
    format: '本机文章',
    metadata: null,
    href: '/?local=' + encodeURIComponent(book.id),
    percentage: book.size && (book.at || book.last) ? (book.at * 100) / book.size : undefined,
  };
}

function formatLabel(book: ShelfBook) {
  if (book.format === 'collection') return book.metadata?.sync ? '同步文集' : '固定文集';
  if (book.format === 'txt' && book.metadata?.sourceFormat === 'epub') return 'EPUB · 纯文本';
  if (book.format === 'epub') return 'EPUB · 翻页版';
  return String(book.metadata?.sourceFormat || book.format).toUpperCase();
}

export function ReadingProgress({ value }: { value: number }) {
  const percent = Math.min(100, Math.max(0, Math.floor(value)));
  return (
    <span className={s.progress}>
      <progress aria-label="阅读进度" value={percent} max={100} />
      {percent === 100 ? (
        <span>
          <Check size={13} />
          已读完
        </span>
      ) : (
        percent + '%'
      )}
    </span>
  );
}

function BookCover({ book }: { book: ShelfBook }) {
  if (book.format === 'collection')
    return (
      <div className={s.edition}>
        <Binding
          front={{
            title: book.title,
            author: book.author || '',
            description: '',
            binding: book.metadata?.binding as Cloth,
          }}
        />
      </div>
    );
  return (
    <div className={s.thumb} data-ink={book.title.charCodeAt(0) % 4} aria-hidden="true">
      <span data-vertical={/^[\u3400-\u9fff]{1,4}$/.test(book.title.trim())}>{book.title}</span>
      <i>INK &amp; CODE</i>
    </div>
  );
}

export default function ShelfBooks({
  books,
  view,
  busy,
  deleting,
  guest,
  remove,
}: {
  books: ShelfBook[];
  view: 'grid' | 'list';
  busy: boolean;
  deleting: boolean;
  guest: boolean;
  remove: (book: ShelfBook) => void;
}) {
  return (
    <section className={s.books} data-view={view} aria-busy={busy} aria-label="资料列表">
      {books.map((book) => (
        <article key={book.id}>
          <Link href={book.href}>
            <BookCover book={book} />
            <div className={s.info}>
              <span className={s.format}>{formatLabel(book)}</span>
              <h3 title={book.title}>{book.title}</h3>
              <p>
                {book.author && book.author !== '未知'
                  ? book.author
                  : new Date(book.createdAt).toLocaleDateString('zh-CN') + ' 添加'}
              </p>
              {book.percentage === undefined ? (
                <span className={s.unread}>
                  <BookOpen size={14} />
                  未读
                </span>
              ) : (
                <ReadingProgress value={book.percentage} />
              )}
            </div>
          </Link>
          <button
            aria-label={(guest ? '移除本机文章 ' : '删除书籍 ') + book.title}
            title={guest ? '移除本机文章' : '删除书籍'}
            disabled={deleting}
            onClick={() => remove(book)}
          >
            <Trash2 size={15} />
          </button>
        </article>
      ))}
    </section>
  );
}
