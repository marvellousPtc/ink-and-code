import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Clock3,
  Download,
  GitCompareArrows,
  LockKeyhole,
  NotebookPen,
  PenLine,
  Quote,
  ScrollText,
} from 'lucide-react';
import { dayKey, entryLabels, journalText } from '@/lib/journal';
import { downloadMarkdown } from '@/lib/download';
import GuestBackup from './GuestBackup';
import type { Daily } from './useDaily';
import j from './journal.module.css';

const filters = ['all', 'note', 'quote', 'link'] as const;
const pageSize = 4;

function RecentNotes({ data, book, now }: { data: Daily; book: (id: string) => void; now: string }) {
  const [kind, setKind] = useState<(typeof filters)[number]>('all');
  const [limit, setLimit] = useState(pageSize);
  const notes = kind === 'all' ? data.notes : data.notes.filter((entry) => entry.kind === kind);
  return (
    <section className={j.recent} aria-label="最近记录">
      <div className={j.recentHeader}>
        <h3>
          <Clock3 size={18} />
          最近记录
        </h3>
        <div className={j.filters} role="group" aria-label="记录类型">
          {filters.map((value) => (
            <button
              key={value}
              aria-pressed={kind === value}
              onClick={() => {
                setKind(value);
                setLimit(pageSize);
              }}
            >
              {value === 'all' ? '全部' : entryLabels[value]}
            </button>
          ))}
        </div>
      </div>
      <div className={j.rows}>
        {data.error && (
          <p className={j.empty} role="status">
            {data.error}　
            <button className="underline underline-offset-4" onClick={data.retry}>
              重新加载
            </button>
          </p>
        )}
        {!data.error && !notes.length && (
          <p className={j.empty} role="status">
            {!data.ready
              ? '正在读取记录…'
              : kind === 'all'
                ? '写下第一条随手记，就能在这里回看。'
                : '还没有' + entryLabels[kind]}
          </p>
        )}
        {notes.slice(0, limit).map((entry) => {
          const Icon = entry.kind === 'note' ? PenLine : entry.kind === 'link' ? Bookmark : Quote;
          const date = dayKey(entry.date);
          const dateLabel =
            date === now ? '今天' : date.slice(0, 4) === now.slice(0, 4) ? date.slice(5) : date;
          return (
            <button className={j.record} onClick={() => book(entry.id)} key={entry.id}>
              <span data-kind={entry.kind}>
                <Icon size={15} />
                {entryLabels[entry.kind]}
              </span>
              <span>{entry.body || entry.quote}</span>
              <time dateTime={entry.date}>{dateLabel}</time>
              <ChevronRight size={16} />
            </button>
          );
        })}
        {notes.length > pageSize && (
          <button
            className={j.more}
            onClick={() => setLimit(limit < notes.length ? limit + pageSize : pageSize)}
          >
            {limit < notes.length ? '查看更多记录' : '收起记录'}
          </button>
        )}
      </div>
    </section>
  );
}

export default function JournalSection({
  data,
  now,
  storage,
  book,
  magazine,
  children,
}: {
  data: Daily;
  now: string;
  storage: string;
  book: (id?: string) => void;
  magazine: () => void;
  children: ReactNode;
}) {
  const month = now.slice(0, 7);
  const days = data.entries.map((e) => dayKey(e.date)).filter((date) => date.startsWith(month));
  return (
    <section className={j.journal} id="mine">
      <div className={j.wrap}>
        <div className={j.header}>
          <h2 className="inkHeading">随手记</h2>
          <p className={j.privacy}>
            <LockKeyhole size={14} />
            {storage}
          </p>
          <button className={j.open} onClick={() => book()}>
            <BookOpen size={17} />
            翻开我的书{data.notes.length ? ' · ' + data.notes.length + ' 页' : ''}
            <ArrowUpRight size={15} />
          </button>
        </div>
        <div className={j.panels}>
          <section id="write" className={j.composer} aria-label="写一条记录">
            {children}
          </section>
          <button className={j.month} onClick={magazine}>
            <span>
              <CalendarDays size={16} />
              我的月刊
            </span>
            <strong>{month.replace('-', ' / ')}</strong>
            <span>
              记录了 {new Set(days).size} 天　·　共 {days.length} 条
            </span>
            <span>
              翻阅与导出 <ArrowRight size={16} />
            </span>
          </button>
        </div>
        <RecentNotes data={data} book={book} now={now} />
        <div className={j.utilities}>
          <Link href="/clips">
            <ScrollText size={16} />
            摘录写作
          </Link>
          <Link href="/admin">
            <NotebookPen size={16} />
            写博客
          </Link>
          <Link href="/library/changes">
            <GitCompareArrows size={16} />
            引用追踪
          </Link>
          <button
            disabled={!data.entries.length}
            onClick={() => downloadMarkdown('我的书', journalText([...data.entries].reverse(), '我的书'))}
          >
            <Download size={16} />
            导出记录 Markdown
          </button>
          {!data.userId && <GuestBackup data={data} />}
        </div>
      </div>
    </section>
  );
}
