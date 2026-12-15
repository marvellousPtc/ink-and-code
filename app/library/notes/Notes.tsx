'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  GitCompareArrows,
  Highlighter,
  History,
  Layers,
  Pencil,
  Search,
  Trash2,
  Loader2,
} from 'lucide-react';
import { deleteHighlightPrompt, useConfirm } from '@/app/components/ConfirmDialog';
import { useAllHighlights } from '@/lib/hooks/use-library';
import s from './notes.module.css';

const colors: Record<string, string> = {
  yellow: '黄色',
  green: '绿色',
  blue: '蓝色',
  pink: '粉色',
  purple: '紫色',
};
export default function Notes({ userId, book }: { userId: string; book: string }) {
  const { highlights, isLoading, error, mutate, updateHighlight, deleteHighlight } = useAllHighlights(userId);
  const confirm = useConfirm();
  const [term, setTerm] = useState(''),
    [source, setSource] = useState(book),
    [color, setColor] = useState(''),
    [only, setOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [edit, setEdit] = useState<{ id: string; note: string; color: string } | null>(null);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState('');
  const books = new Map(highlights.map((h) => [h.bookId, h.book.title]));
  const visible = highlights.filter(
    (h) =>
      (!source || h.bookId === source) &&
      (!color || h.color === color) &&
      (!only || h.note) &&
      [h.text, h.note, h.book.title].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
  );
  const chosen = selected.filter((id) => highlights.some((h) => h.id === id));
  const change = async (id: string, remove = false) => {
    if (busy) return;
    if (remove && !(await confirm(deleteHighlightPrompt))) return;
    setBusy(true);
    setFailure('');
    try {
      if (remove) {
        await deleteHighlight({ id });
        setSelected((list) => list.filter((x) => x !== id));
      } else if (edit) await updateHighlight(edit);
      if (edit?.id === id) setEdit(null);
      await mutate();
    } catch {
      setFailure('更改未保存，请重试。');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="desk">
      <div className="pageHead">
        <h1>我的笔记</h1>
        {!!highlights.length && (
          <div className="rowActions">
            <Link className="lineButton" href={'/library/notes/replay' + (source ? '?book=' + source : '')}>
              <History size={16} />
              观点回放
            </Link>
            <Link className="lineButton" href={'/library/changes' + (source ? '?book=' + source : '')}>
              <GitCompareArrows size={16} />
              引用追踪
            </Link>
            <Link
              className="inkButton"
              href={'/library/synthesis' + (chosen.length ? '?notes=' + chosen.join(',') : '')}
            >
              <Layers size={16} />
              整理观点{chosen.length ? ' · ' + chosen.length : ''}
            </Link>
          </div>
        )}
      </div>
      {isLoading ? (
        <div className="inkEmpty">
          <Loader2 className="animate-spin" />
        </div>
      ) : error ? (
        <div className="inkEmpty">
          笔记加载失败
          <button className="lineButton" onClick={() => mutate()}>
            重试
          </button>
        </div>
      ) : !highlights.length ? (
        <div className="inkPanel inkEmpty">
          <Highlighter size={34} />
          <h2>划一句，写下你想到的事</h2>
          <div className="rowActions">
            <Link className="inkButton" href="/clips">
              <Highlighter size={16} />
              摘录写作
            </Link>
            <Link
              className="lineButton"
              href={book ? '/library/read/' + encodeURIComponent(book) : '/library'}
            >
              <BookOpen size={16} />
              {book ? '回到这本书' : '去书架选书'}
            </Link>
          </div>
        </div>
      ) : (
        <div className={s.layout}>
          <aside>
            <h2>来源</h2>
            <button aria-pressed={!source} onClick={() => setSource('')}>
              全部笔记<span>{highlights.length}</span>
            </button>
            {[...books].map(([id, name]) => (
              <button key={id} aria-pressed={source === id} onClick={() => setSource(id)} title={name}>
                <span className="truncate">{name}</span>
                <span>{highlights.filter((h) => h.bookId === id).length}</span>
              </button>
            ))}
          </aside>
          <div className="min-w-0">
            <div className={s.filter}>
              <label className="inkField">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="搜索划线、批注或资料"
                  aria-label="搜索笔记"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
              </label>
              <select
                className={'inkField ' + s.mobile}
                aria-label="选择来源"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                <option value="">全部来源</option>
                {[...books].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label="按颜色筛选"
                className="inkField"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              >
                <option value="">全部颜色</option>
                {Object.entries(colors).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <button className="lineButton" aria-pressed={only} onClick={() => setOnly(!only)}>
                {only && <Check size={15} />}有批注
              </button>
            </div>
            {failure && (
              <p className="inkError mb-3" role="alert">
                {failure}
              </p>
            )}
            {!visible.length && (
              <div className="inkEmpty">
                没有匹配的笔记
                <button
                  className="lineButton"
                  onClick={() => {
                    setTerm('');
                    setSource('');
                    setOnly(false);
                    setColor('');
                  }}
                >
                  清除筛选
                </button>
              </div>
            )}
            {visible.map((h) => (
              <article
                key={h.id}
                className={'inkPanel ' + s.note}
                data-selected={chosen.includes(h.id)}
                data-color={h.color}
              >
                <div className={s.top}>
                  <label>
                    <input
                      type="checkbox"
                      checked={chosen.includes(h.id)}
                      disabled={chosen.length >= 24 && !chosen.includes(h.id)}
                      onChange={(e) =>
                        setSelected(e.target.checked ? [...chosen, h.id] : chosen.filter((id) => id !== h.id))
                      }
                      aria-label={'选取划线 ' + h.text.slice(0, 24)}
                    />
                    <span className="truncate">{h.book.title}</span>
                  </label>
                  <button
                    className="iconButton"
                    aria-label="编辑批注"
                    disabled={busy || !!edit}
                    onClick={() => setEdit({ id: h.id, note: h.note ?? '', color: h.color })}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="iconButton"
                    aria-label="删除划线"
                    disabled={busy}
                    onClick={() => change(h.id, true)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <blockquote>{h.text}</blockquote>
                {h.adopted && (
                  <details className="my-4">
                    <summary className="text-sm">已采用的新版依据 · V{h.adopted.number}</summary>
                    <p className="mt-2">{h.adopted.text}</p>
                  </details>
                )}
                {edit?.id === h.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      change(h.id);
                    }}
                  >
                    <textarea
                      className="inkField"
                      autoFocus
                      aria-label="批注"
                      placeholder="记录你的想法"
                      value={edit.note}
                      onChange={(e) => setEdit({ ...edit, note: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEdit(null);
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter')
                          e.currentTarget.form?.requestSubmit();
                      }}
                    />
                    <div className="rowActions mt-3">
                      <select
                        aria-label="划线颜色"
                        className="inkField mr-auto"
                        value={edit.color}
                        onChange={(e) => setEdit({ ...edit, color: e.target.value })}
                      >
                        {Object.entries(colors).map(([key, c]) => (
                          <option key={key} value={key}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="lineButton"
                        disabled={busy}
                        onClick={() => setEdit(null)}
                      >
                        取消
                      </button>
                      <button className="inkButton" disabled={busy}>
                        保存
                      </button>
                    </div>
                  </form>
                ) : (
                  h.note && <p>{h.note}</p>
                )}
                <div className="rowBetween mt-5">
                  <Link href={'/library/notes/' + h.id}>
                    查看笔记与写作
                    <ArrowUpRight size={14} />
                  </Link>
                  <Link href={'/library/read/' + h.bookId + '?note=' + h.id}>
                    回到原文
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
            {chosen.length > 0 && (
              <div className={'rowBetween ' + s.selection}>
                <button onClick={() => setSelected([])}>取消选择</button>
                <Link className="inkButton" href={'/library/synthesis?notes=' + chosen.join(',')}>
                  整理观点 · {chosen.length} <ArrowUpRight size={15} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
