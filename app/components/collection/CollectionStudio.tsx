'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSWRConfig } from 'swr';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  FileText,
  Folder,
  Library,
  Loader2,
  Palette,
  X,
} from 'lucide-react';
import {
  bindings,
  sample,
  type Choice,
  type Source,
  type Collection,
  type Front,
  type Binding as BindingName,
} from '@/lib/collections/types';
import Binding from './Binding';
import s from './collection.module.css';

type Props = {
  userId?: string;
  source?: Source;
  example?: boolean;
  close: () => void;
  onSaved?: (id: string) => void;
};
const route = '/api/library/collections';
async function request(params?: object, signal?: AbortSignal) {
  const response = await fetch(route, {
    method: params ? 'POST' : 'GET',
    cache: 'no-store',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: params ? JSON.stringify(params) : undefined,
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || '加载失败，请重试');
  return response;
}
export default function CollectionStudio({ userId, source, example, close, onSaved }: Props) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const dialog = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [selected, setSelected] = useState(source);
  const [volume, setVolume] = useState<Collection | null>(example ? sample : null);
  const [front, setFront] = useState<Front>(sample);
  const [sync, setSync] = useState(true);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<'preview' | 'design'>(source?.kind === 'folder' ? 'design' : 'preview');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(example ? '' : 'loading');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [done, setDone] = useState('');
  const chapter = volume?.chapters[index];
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    if (example) return;
    const controller = new AbortController();
    async function load() {
      const response = await request(
        selected ? { owner: userId, action: 'preview', source: selected } : undefined,
        controller.signal,
      );
      const { data } = await response.json();
      if (controller.signal.aborted) return;
      if (selected) {
        const book: Collection = data;
        setVolume(book);
        setFront({
          title: book.title,
          description: book.description,
          author: book.author,
          binding: book.binding,
        });
        setSync(book.sync && !book.unavailable);
        setIndex(0);
      } else {
        if (data.userId !== userId) throw Error('登录状态已改变，请刷新页面');
        setChoices(data.choices);
      }
    }
    load()
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy('');
      });
    return () => controller.abort();
  }, [example, selected, userId, retry]);

  function choose(next?: Source) {
    setDone('');
    setError('');
    setVolume(null);
    setBusy('loading');
    setSelected(next);
    setView(next?.kind === 'folder' ? 'design' : 'preview');
  }
  function turn(n: number) {
    setIndex(n);
    setView('preview');
    paper.current?.scrollTo({ top: 0 });
  }
  async function act(action: 'pdf' | 'epub' | 'save') {
    if (busy || !volume || example || !selected || !front.title.trim()) return;
    setBusy(action);
    setError('');
    setDone('');
    try {
      const response = await request({ action, owner: userId, source: selected, front, sync });
      if (action === 'save') {
        const {
          data: { id },
        } = await response.json();
        void mutate(
          (key) => typeof key === 'string' && (key.startsWith('/api/library/list') || key === '/api/journal'),
        );
        close();
        if (onSaved) onSaved(id);
        else router.push('/library/read/' + id);
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = front.title.trim().replace(/[\\/:*?"<>|]/g, '_') + '.' + action;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setDone('已生成 ' + action.toUpperCase());
    } catch (err) {
      setError(err instanceof Error ? err.message : '请稍后重试');
    } finally {
      setBusy('');
    }
  }
  const entries = choices.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  const writing = !!busy && busy !== 'loading';
  const canSave = !!front.title.trim() && !busy;
  const existing = selected?.kind === 'book';
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-label={example ? '翻阅样书' : '博客成书'}
      onCancel={(e) => {
        e.preventDefault();
        if (!writing) close();
      }}
      onKeyDown={(e) => {
        if (
          view !== 'preview' ||
          !volume ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement ||
          e.altKey ||
          e.metaKey ||
          e.ctrlKey
        )
          return;
        if (e.key === 'ArrowRight' && index < volume.chapters.length - 1) turn(index + 1);
        if (e.key === 'ArrowLeft' && index > 0) turn(index - 1);
      }}
      onClick={(e) => {
        if (!writing && e.target === e.currentTarget) close();
      }}
    >
      <div className={s.studio}>
        <header>
          <strong>
            <BookOpen size={19} />
            {example ? '翻阅样书' : '博客成书'}
          </strong>
          {volume && !example && (
            <div className="pillTabs">
              <button onClick={() => turn(index)} aria-pressed={view === 'preview'}>
                阅读预览
              </button>
              <button
                onClick={() => {
                  setView('design');
                  paper.current?.scrollTo({ top: 0 });
                }}
                aria-pressed={view === 'design'}
              >
                封面设置
              </button>
            </div>
          )}
          <button
            className="iconButton"
            type="button"
            aria-label="关闭文集"
            disabled={writing}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        {busy === 'loading' ? (
          <div className="inkEmpty" role="status">
            <Loader2 className="animate-spin" />
            正在整理文章…
          </div>
        ) : !volume && !error ? (
          <div className={s.picker}>
            <h2>选择一个文件夹或一篇博客</h2>
            {choices.length > 0 ? (
              <>
                <input
                  className="inkField"
                  type="search"
                  value={query}
                  aria-label="查找文稿"
                  placeholder="查找文件夹或文章"
                  onChange={(e) => setQuery(e.target.value)}
                />
                {entries.map((item) => (
                  <button key={item.kind + item.id} onClick={() => choose(item)}>
                    {item.kind === 'folder' ? <Folder size={18} /> : <FileText size={18} />}
                    <span>{item.name}</span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!entries.length && <p>没有匹配的文稿</p>}
              </>
            ) : (
              <>
                <p>写下第一篇文章，就能放进自己的书。</p>
                <Link className="inkButton" href="/admin" onNavigate={close}>
                  去写博客
                </Link>
              </>
            )}
          </div>
        ) : volume && chapter ? (
          <div className={s.body} data-view={view}>
            <aside>
              <Binding front={front} />
              {view === 'preview' ? (
                <>
                  <h3>
                    目录 <small>{volume.chapters.length} 章</small>
                  </h3>
                  <div className={s.toc}>
                    {volume.chapters.map((item, i) => (
                      <button
                        key={item.id}
                        aria-current={i === index ? 'page' : undefined}
                        onClick={() => turn(i)}
                      >
                        <small>{String(i + 1).padStart(2, '0')}</small>
                        <span>{item.title}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p>{volume.chapters.length} 章 · 文字版</p>
              )}
            </aside>
            <div className={s.paper} ref={paper}>
              {view === 'preview' ? (
                <article key={chapter.id}>
                  <select
                    aria-label="选择章节"
                    className="inkField"
                    value={index}
                    onChange={(e) => turn(+e.target.value)}
                  >
                    {volume.chapters.map((item, i) => (
                      <option key={item.id} value={i}>
                        {i + 1}　{item.title}
                      </option>
                    ))}
                  </select>
                  <small>第 {index + 1} 章</small>
                  <h2>{chapter.title}</h2>
                  <div>{chapter.body}</div>
                  {!example && !volume.unavailable && volume.sync && (
                    <Link
                      className={s.edit}
                      href={'/admin?draft=' + encodeURIComponent(chapter.id)}
                      onNavigate={close}
                    >
                      回到原稿 <ArrowRight size={14} />
                    </Link>
                  )}
                </article>
              ) : (
                <fieldset disabled={writing} className={s.form}>
                  <label>
                    书名
                    <input
                      required
                      className="inkField"
                      placeholder="给这本书取个名字"
                      value={front.title}
                      maxLength={80}
                      onChange={(e) => setFront({ ...front, title: e.target.value })}
                    />
                  </label>
                  <label>
                    作者
                    <input
                      className="inkField"
                      value={front.author}
                      maxLength={40}
                      onChange={(e) => setFront({ ...front, author: e.target.value })}
                    />
                  </label>
                  <label>
                    简介
                    <textarea
                      className="inkField"
                      rows={2}
                      value={front.description}
                      maxLength={400}
                      onChange={(e) => setFront({ ...front, description: e.target.value })}
                    />
                  </label>
                  <div className={s.colors}>
                    <Palette size={17} />
                    封面
                    {(Object.keys(bindings) as BindingName[]).map((key) => (
                      <button
                        key={key}
                        style={{ background: bindings[key].ink }}
                        onClick={() => setFront({ ...front, binding: key })}
                        title={bindings[key].name}
                        aria-label={bindings[key].name}
                        aria-pressed={front.binding === key}
                      >
                        {front.binding === key && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                  <label className={s.sync}>
                    <input
                      type="checkbox"
                      disabled={volume.unavailable || (existing && !volume.sync)}
                      checked={sync}
                      onChange={(e) => setSync(e.target.checked)}
                    />
                    跟随原稿更新
                  </label>
                  <p>
                    {volume.unavailable
                      ? '原稿暂不可用，当前展示上次保存的版本。'
                      : sync
                        ? '打开书时自动同步已保存的正文和章节顺序。'
                        : existing
                          ? '这本书会保留当前内容，停止自动同步。'
                          : '另存一份固定版本，后续修改不会影响它。'}
                  </p>
                  <p>
                    只收录文字，跳过图片和空文章。{volume.source.kind === 'folder' ? '包含子文件夹。' : ''}
                  </p>
                </fieldset>
              )}
            </div>
          </div>
        ) : null}
        {(error || done) && (
          <div className={s.notice} role={error ? 'alert' : 'status'}>
            {error || done}
            {error && !volume && (
              <button
                onClick={() => {
                  setBusy('loading');
                  setRetry((n) => n + 1);
                  setError('');
                }}
              >
                重试
              </button>
            )}
          </div>
        )}
        <footer>
          {view === 'preview' && volume ? (
            <div className={s.turn}>
              <button
                className="iconButton"
                disabled={!index}
                aria-label="上一章"
                onClick={() => turn(index - 1)}
              >
                <ArrowLeft size={17} />
              </button>
              {index + 1} / {volume.chapters.length}
              <button
                className="iconButton"
                disabled={index === volume.chapters.length - 1}
                aria-label="下一章"
                onClick={() => turn(index + 1)}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          ) : selected && !existing ? (
            <button className="lineButton" onClick={() => choose()} disabled={!!busy}>
              重新选择
            </button>
          ) : (
            <span />
          )}
          {example ? (
            <Link className="inkButton" href="/admin" onNavigate={close}>
              写自己的书 <ArrowRight size={15} />
            </Link>
          ) : (
            volume && (
              <div className={s.export}>
                {(['epub', 'pdf'] as const).map((type) => (
                  <button
                    className="lineButton"
                    disabled={!canSave}
                    key={type}
                    onClick={() => act(type)}
                    aria-label={'导出 ' + type.toUpperCase()}
                  >
                    {busy === type ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                    {type.toUpperCase()}
                  </button>
                ))}
                {view === 'design' ? (
                  <button className="inkButton" disabled={!canSave} onClick={() => act('save')}>
                    <Library size={16} />
                    {busy === 'save'
                      ? '保存中…'
                      : existing || (sync && volume.bookId)
                        ? '更新书架'
                        : '放入书架'}
                  </button>
                ) : (
                  <button
                    className="inkButton"
                    onClick={() => {
                      setView('design');
                      paper.current?.scrollTo({ top: 0 });
                    }}
                  >
                    制作成书 <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )
          )}
        </footer>
      </div>
    </dialog>
  );
}
