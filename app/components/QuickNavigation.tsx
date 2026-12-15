'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  BookPlus,
  History,
  Layers,
  Upload,
  NotebookPen,
  CalendarDays,
  CircleHelp,
  CreditCard,
  Feather,
  Files,
  GitCompareArrows,
  Highlighter,
  Library,
  LifeBuoy,
  Loader2,
  LockKeyhole,
  PenLine,
  Search,
  X,
} from 'lucide-react';
import { readingDestinations } from '@/lib/reading-destinations';
import { Wordmark } from './BrandMark';
import s from './navigation.module.css';

export const mainDestinations = [
  { href: '/#today', label: '今日', icon: CalendarDays, aliases: '阅读 时间 试读' },
  { href: '/library', label: '私人书架', icon: Library, aliases: '读书 书籍 图书' },
  { href: '/#mine', label: '随手记', icon: PenLine, aliases: '我的书 回忆 记录 想法' },
  { href: '/admin', label: '写博客', icon: Feather, aliases: '创作 写作 草稿 文档 文章 博文' },
];

const destinations = [
  ...mainDestinations,
  { href: '/library/notes', label: '我的笔记', icon: Highlighter, aliases: '划线 批注 摘录' },
  { href: '/clips', label: '摘录写作', icon: Files, aliases: '卡片' },
  { href: '/library/changes', label: '引用追踪', icon: GitCompareArrows, aliases: '专业版 版本 对比' },
  { href: '/pricing', label: '版本与价格', icon: CreditCard, aliases: '订单 付费 会员 支付 收费 多少钱' },
  { href: '/help', label: '帮助中心', icon: CircleHelp, aliases: '指南 使用' },
  { href: '/support', label: '联系支持', icon: LifeBuoy, aliases: '反馈 客服' },
  { href: '/privacy', label: '隐私说明', icon: LockKeyhole, aliases: '保密 保护' },
];

type BookResult = { id: string; title: string; userId: string };
export default function QuickNavigation({
  active,
  search,
  userId,
  close,
}: {
  active: string;
  search: boolean;
  userId?: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [results, setResults] = useState<{ query: string; books: BookResult[]; failed?: boolean }>({
    query: '',
    books: [],
  });
  const query = value.trim().toLowerCase();
  const [index, setIndex] = useState(0);
  const waiting = !!userId && !!query && results.query !== query;
  const routes = readingDestinations(!userId);
  const actions = [
    { href: routes.importBook, label: '导入资料', icon: Upload, aliases: '导入我的书 上传 文件 导入书籍' },
    { href: routes.magazine, label: '我的月刊', icon: NotebookPen, aliases: '私人月刊 期刊 打印 导出' },
    { href: routes.collection, label: '博客成书', icon: BookPlus, aliases: '制作成书 文集 样书' },
    { href: routes.replay, label: '观点回放', icon: History, aliases: '回放笔记' },
    { href: routes.synthesis, label: '整理观点', icon: Layers, aliases: '笔记成稿 写作演示' },
  ];
  const matches = [...destinations, ...actions].filter((item) =>
    (item.label + ' ' + item.aliases).includes(query),
  );
  const books = query && userId && query === results.query ? results.books : [];
  const items = [
    ...matches,
    ...books.map((book) => ({ label: book.title, href: '/library/read/' + book.id, icon: BookOpen })),
  ];
  const selected = Math.min(index, items.length - 1);
  const resultsRef = useRef<HTMLDivElement>(null);
  const queued = useRef('');
  useEffect(() => {
    if (!waiting && query && queued.current === query) {
      queued.current = '';
      if (!results.failed && selected >= 0) resultsRef.current?.querySelectorAll('a')[selected]?.click();
    }
  }, [waiting, query, results.failed, selected]);

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    if (search) input.current?.focus({ preventScroll: true });
    return () => panel.close();
  }, [search]);
  useEffect(() => {
    if (!userId || !query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/library/list?limit=5&search=' + encodeURIComponent(query), {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) throw Error();
        const { data } = await res.json();
        if (!controller.signal.aborted)
          setResults({ query, books: data.list.filter((book: BookResult) => book.userId === userId) });
      } catch {
        if (!controller.signal.aborted) setResults({ query, books: [], failed: true });
      }
    }, 200);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, userId]);

  function move(next: number) {
    const i = (next + items.length) % items.length;
    setIndex(i);
    dialog.current?.querySelectorAll('a')[i]?.scrollIntoView({ block: 'nearest' });
  }
  return (
    <dialog
      aria-label="快捷导航"
      className={s.finder}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={s.finderBody}>
        <div className={s.finderTitle}>
          <Wordmark />
          <button className="iconButton" aria-label="关闭导航菜单" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className={s.field}>
          <Search size={18} />
          <input
            ref={input}
            type="text"
            autoComplete="off"
            maxLength={120}
            value={value}
            placeholder={userId ? '搜索书名、作者或功能' : '搜索功能和页面'}
            aria-label="搜索功能和书架"
            enterKeyHint="search"
            onChange={(e) => {
              queued.current = '';
              setValue(e.target.value);
              setIndex(0);
              resultsRef.current?.scrollTo(0, 0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || (e.repeat && e.key === 'Enter')) return;
              if (e.key === 'Enter' && waiting && items.length === 0) {
                e.preventDefault();
                queued.current = query;
                return;
              }
              if (!items.length) return;
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                move(selected + (e.key === 'ArrowDown' ? 1 : -1));
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                dialog.current?.querySelectorAll('a')[selected]?.click();
              }
            }}
          />
          {waiting ? (
            <Loader2 size={17} className="animate-spin" />
          ) : value ? (
            <button
              aria-label="清空搜索"
              onClick={() => {
                setValue('');
                setIndex(0);
                input.current?.focus();
              }}
            >
              <X size={17} />
            </button>
          ) : null}
        </div>
        <div className={s.results} ref={resultsRef} aria-busy={waiting}>
          <span role="status" className="sr-only">
            {query && !waiting && items.length
              ? '找到 ' + items.length + ' 项，当前选中' + items[selected].label
              : ''}
          </span>
          {!items.length && !waiting && !(results.failed && query === results.query) && (
            <p role="status">没有匹配的结果，换个关键词试试。</p>
          )}
          {results.failed && query === results.query && <p role="alert">暂时无法搜索书架，请稍后重试。</p>}
          {items.map(({ href, label, icon: Icon }, i) => (
            <Link
              key={href}
              href={href}
              aria-current={href === active ? 'page' : undefined}
              data-selected={i === selected && (search || !!query)}
              onMouseEnter={() => setIndex(i)}
              onClick={(event) => {
                // A draft guard can prevent navigation before Next calls onNavigate.
                if (event.defaultPrevented) close();
              }}
              onNavigate={close}
            >
              <Icon size={18} />
              <span>{label}</span>
              {i >= matches.length ? (
                <small>私人书架</small>
              ) : href.startsWith('/help?demo=') ? (
                <small>演示</small>
              ) : (
                <ArrowUpRight size={15} />
              )}
            </Link>
          ))}
        </div>
        <div className={s.keyHelp}>
          <span>↑ ↓ 选择　↵ 打开</span>
          <span>Esc 关闭</span>
        </div>
      </div>
    </dialog>
  );
}
