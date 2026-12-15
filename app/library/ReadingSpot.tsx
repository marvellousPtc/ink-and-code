import { readingDestinations } from '@/lib/reading-destinations';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  GitCompareArrows,
  Highlighter,
  History,
  Layers,
  NotebookPen,
} from 'lucide-react';
import type { getTrackingSources } from '@/lib/reference-tracking/store';
import useSWR from 'swr';
import { ReadingProgress, type ShelfBook } from './ShelfBooks';
import s from './library.module.css';

export default function ReadingSpot({
  guest,
  recent,
  loading,
}: {
  guest: boolean;
  recent?: ShelfBook;
  loading: boolean;
}) {
  const { data: tracking } = useSWR<Awaited<ReturnType<typeof getTrackingSources>>>(
    guest ? null : '/api/library/changes',
  );
  const reviewBook = tracking?.tracks.find((t) => t.pending)?.bookId;
  const pending = tracking?.tracks.reduce((sum, t) => sum + t.pending, 0) ?? 0;
  const routes = readingDestinations(guest);
  const shortcuts = guest
    ? [
        { label: '随手记', detail: '记下一刻灵感', href: '/#mine', icon: NotebookPen },
        { label: '摘录写作', detail: '选取原文片段', href: '/clips', icon: Highlighter },
        { label: '观点回放', detail: '体验笔记回放', href: routes.replay, icon: History },
        { label: '写作演示', detail: '从笔记到博客', href: routes.synthesis, icon: Layers },
      ]
    : [
        { label: '我的笔记', detail: '查找划线与批注', href: '/library/notes', icon: Highlighter },
        { label: '整理观点', detail: '将笔记整理成稿', href: routes.synthesis, icon: Layers },
        { label: '观点回放', detail: '重温读过的片段', href: routes.replay, icon: History },
        {
          label: '引用追踪',
          detail: pending ? pending + ' 条待复核' : '对比原文变化',
          href: reviewBook ? '/library/changes?book=' + encodeURIComponent(reviewBook) : '/library/changes',
          icon: GitCompareArrows,
        },
      ];
  const progress = recent?.percentage;
  return (
    <div className={s.resume}>
      {loading ? (
        <div className={s.cover} role="status">
          正在整理书架…
        </div>
      ) : (
        <Link className={s.cover} href={recent?.href ?? '/#today'}>
          <span className={s.eyebrow}>
            <BookOpen size={17} />
            {recent ? (guest ? '本机阅读' : '最近阅读') : '今日阅读 · 原创试读'}
          </span>
          <strong title={recent?.title}>{recent?.title || '留几分钟，读一篇。'}</strong>
          <div className={s.continue}>
            <span>
              {!recent
                ? '选择阅读时间'
                : progress === undefined
                  ? '开始阅读'
                  : progress >= 100
                    ? '再次打开'
                    : '继续阅读'}
              <ArrowRight size={16} />
            </span>
            {progress !== undefined && <ReadingProgress value={progress} />}
          </div>
        </Link>
      )}
      <nav className={s.shortcuts} aria-label="阅读与写作">
        {shortcuts.map(({ label, detail, href, icon: Icon }) => (
          <Link key={href} href={href}>
            <span>
              <Icon size={20} />
            </span>
            <div>
              {label}
              <small>{detail}</small>
            </div>
            <ArrowUpRight size={15} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
