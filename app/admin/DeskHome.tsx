'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Clock3,
  FileText,
  Folder,
  Highlighter,
  Layers,
  Loader2,
  LockKeyhole,
  PenLine,
  X,
} from 'lucide-react';
import { useArticleList, useCategoryList } from '@/lib/hooks';
import WritingIllustration from './WritingIllustration';
import s from './writing.module.css';

function editedAt(date: Date) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (date.toDateString() === today.toDateString()) return '今天 ' + time;
  if (date.toDateString() === yesterday.toDateString()) return '昨天 ' + time;
  return date.toLocaleDateString('zh-CN', {
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    month: 'short',
    day: 'numeric',
  });
}

export default function DeskHome({
  category,
  clearCategory,
  creating,
  create,
  makeBook,
  open,
}: {
  category: string | null;
  clearCategory: () => void;
  creating: boolean;
  create: () => void;
  makeBook: () => void;
  open: (id: string) => void;
}) {
  const { data, error, mutate } = useArticleList({ showAll: true, limit: 1000 });
  const { data: categories } = useCategoryList();
  const folder = categories?.find((item) => item.id === category);
  const [showMore, setShowMore] = useState(false);
  const recent = data?.list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className={s.homeScroll}>
      <div className={s.start}>
        <div className={s.intro}>
          <div>
            <h1>博客工作台</h1>
            <p>
              <LockKeyhole size={14} />
              草稿自动保存，仅自己可见
            </p>
            <div className={s.newDraft}>
              <button disabled={creating} onClick={create}>
                {creating ? <Loader2 className="animate-spin" size={17} /> : <PenLine size={17} />}
                {creating ? '创建中…' : '新建文档'}
              </button>
              {folder && (
                <button
                  aria-label={'取消选择文件夹 ' + folder.name}
                  title={'保存到 ' + folder.name + '，点击取消选择'}
                  onClick={clearCategory}
                >
                  <Folder size={14} />
                  <span>{folder.name}</span>
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
          <WritingIllustration />
        </div>

        <nav className={s.shortcuts} aria-label="写作工具">
          <Link href="/clips">
            <span>
              <Highlighter size={20} />
            </span>
            <div>
              摘录写作<small>选取原文片段写作</small>
            </div>
            <ArrowUpRight size={15} />
          </Link>
          <Link href="/library/synthesis">
            <span>
              <Layers size={20} />
            </span>
            <div>
              从笔记开始<small>将多条笔记整理成稿</small>
            </div>
            <ArrowUpRight size={15} />
          </Link>
          <button onClick={makeBook}>
            <span>
              <BookOpen size={20} />
            </span>
            <div>
              制作成书<small>{folder ? '将所选文件夹装订成册' : '将文档装订成册'}</small>
            </div>
            <ArrowUpRight size={15} />
          </button>
        </nav>

        <section className={s.recent}>
          <div className={s.recentHeader}>
            <h2>
              <Clock3 size={18} />
              最近编辑
            </h2>
            {recent && recent.length > 5 && (
              <button aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>
                {showMore ? '收起' : '查看更多'}
                <ChevronRight size={14} />
              </button>
            )}
          </div>
          {error ? (
            <div className={s.placeholder} role="alert">
              文档加载失败 <button onClick={() => mutate()}>重新加载</button>
            </div>
          ) : !recent ? (
            <div className={s.placeholder}>
              <Loader2 size={19} className="animate-spin" aria-label="加载中" />
            </div>
          ) : !recent.length ? (
            <div className={s.placeholder}>
              <FileText size={23} strokeWidth={1.5} />
              <p>还没有编辑过的文档</p>
              <button disabled={creating} onClick={create}>
                写下第一篇博客
              </button>
            </div>
          ) : (
            recent.slice(0, showMore ? recent.length : 5).map((post) => {
              const date = new Date(post.updatedAt);
              return (
                <button key={post.id} className={s.recentRow} onClick={() => open(post.id)}>
                  <FileText size={17} />
                  <span className="truncate" title={post.title}>
                    {post.title || '无标题文档'}
                  </span>
                  <span className={s.location}>
                    <Folder size={14} />
                    <span className="truncate">{post.category?.name || '未分类'}</span>
                  </span>
                  <time dateTime={post.updatedAt} title={date.toLocaleString('zh-CN')}>
                    {editedAt(date)}
                  </time>
                  <ChevronRight size={15} />
                </button>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
