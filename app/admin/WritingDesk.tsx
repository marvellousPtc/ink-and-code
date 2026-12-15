'use client';
import { useEffect, useCallback, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSWRConfig } from 'swr';
import type { Editor } from '@tiptap/core';
import {
  BookOpen,
  Check,
  Download,
  ArrowLeft,
  CloudCheck,
  Tags,
  Loader2,
  PanelLeft,
  Quote,
  Trash2,
  X,
} from 'lucide-react';
import {
  useArticle,
  useArticleList,
  useCreateArticle,
  useDeleteArticle,
  useUpdateArticle,
  type Article,
} from '@/lib/hooks/use-articles';
import { useAllHighlights } from '@/lib/hooks/use-library';
import type { Source } from '@/lib/collections/types';
import CollectionStudio from '../components/collection/CollectionStudio';
import DocumentPane from './DocumentPane';
import DeskHome from './DeskHome';
import DocumentActions from '@/app/components/DocumentActions';
import DocTree from '@/app/components/DocTree';
import { useConfirm } from '@/app/components/ConfirmDialog';
import { ApiError } from '@/lib/fetcher';
import { downloadMarkdown } from '@/lib/download';
import { draftMarkdown } from '@/lib/draft-markdown';
import { citationNodes } from '@/lib/synthesis';
import { findLinkedHighlights } from '@/lib/reference-tracking/matching';
import s from './writing.module.css';
const TiptapEditor = dynamic(() => import('@/app/components/TiptapEditor'), {
  ssr: false,
  loading: () => (
    <div className="inkEmpty">
      <Loader2 className="animate-spin" />
    </div>
  ),
});
type Props = { bind?: boolean; initialId: string | null; userId: string };
type Scratch = { title: string; content: string; excerpt: string; tags: string };
const refreshList = (k: unknown) => typeof k === 'string' && k.startsWith('/api/article/list');
export default function WritingDesk({ initialId, userId, bind }: Props) {
  const { mutate } = useSWRConfig();
  const confirm = useConfirm();
  const [paneMode, setPaneMode] = useState<'drawer' | 'hidden' | null>(null);
  const drawerOpen = paneMode === 'drawer';
  const toggle = useRef<HTMLButtonElement>(null);
  const closeDrawer = useRef<HTMLButtonElement>(null);
  const [id, setId] = useState(initialId);
  const [studio, setStudio] = useState<{ source?: Source } | null>(bind ? {} : null);
  async function makeBook(source?: Source) {
    if (flush.current && !(await flush.current())) return;
    if (drawerOpen) setPaneMode(null);
    setStudio({ source });
  }
  const [category, setCategory] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const { data, error } = useArticle(id);
  const { data: list } = useArticleList({ showAll: true, limit: 1000 });
  const [newDraft, setNewDraft] = useState(false);
  const { trigger: create, isMutating: creating } = useCreateArticle();
  const { trigger: remove } = useDeleteArticle();
  const flush = useRef<null | (() => Promise<boolean>)>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const reset = () => setPaneMode(null);
    media.addEventListener('change', reset);
    return () => media.removeEventListener('change', reset);
  }, []);
  useEffect(() => {
    if (!drawerOpen) return;
    closeDrawer.current?.focus();
    const opener = toggle.current;
    function dismiss(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]'))
        setPaneMode(null);
    }
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('keydown', dismiss);
      opener?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  function open(next: string | null, created = false) {
    setCategory(null);
    setNewDraft(created);
    setId(next);
    setMessage('');
    if (drawerOpen) setPaneMode(null);
    window.history.replaceState(null, '', next ? '/admin?draft=' + encodeURIComponent(next) : '/admin');
  }
  async function select(next: string | null, type: 'article' | 'category' | null) {
    if (type === 'category') {
      if (!id) setCategory(category === next ? null : next);
      return;
    }
    if (next === id) {
      if (drawerOpen) setPaneMode(null);
      return;
    }
    if (flush.current && !(await flush.current())) return;
    open(next);
  }
  async function add(categoryId: string | null) {
    if (creating || (flush.current && !(await flush.current()))) return;
    try {
      const result = await create({
        title: '无标题文档',
        slug: 'post-' + crypto.randomUUID(),
        content: '',
        categoryId,
        published: false,
      });
      if (result) {
        await mutate('/api/article/detail?id=' + result.id, result, { revalidate: false });
        open(result.id, true);
        void mutate(refreshList);
      }
    } catch {
      setMessage('创建失败，请重试');
    }
  }
  async function discard(target: string) {
    if (
      !(await confirm({
        title: '删除文档？',
        description: '删除后无法恢复。书架中的独立副本和引用追踪记录需另行删除。',
        confirmText: '删除',
        variant: 'destructive',
      }))
    )
      return;
    try {
      await remove({ id: target });
      if (id === target) open(null);
      await mutate(refreshList);
      sessionStorage.removeItem('ink-writing:' + userId + ':' + target);
    } catch {
      setMessage('删除失败，请重试');
    }
  }
  return (
    <div className={s.desk} data-immersive="">
      {drawerOpen && (
        <button
          className={s.backdrop}
          onClick={() => setPaneMode(null)}
          tabIndex={-1}
          aria-label="收起侧栏"
        />
      )}
      {studio && (
        <CollectionStudio
          source={studio.source}
          userId={userId}
          close={() => {
            setStudio(null);
            if (bind && location.search === '?bind=1') history.replaceState(null, '', '/admin');
          }}
        />
      )}
      <DocumentPane open={paneMode === null ? null : drawerOpen}>
        <div className={s.paneTitle}>
          <h2>我的文档</h2>
          {list && <span>{list.pagination.total} 篇</span>}
          <button ref={closeDrawer} onClick={() => setPaneMode(null)} aria-label="关闭文档列表">
            <X size={18} />
          </button>
        </div>
        <DocTree
          selectedId={category || id}
          selectedType={category ? 'category' : id ? 'article' : null}
          onSelect={select}
          onAddArticle={add}
          onDeleteArticle={discard}
          creating={creating}
          onMakeBook={(kind, id) => makeBook({ kind, id })}
          onRemoveSelection={() => open(null)}
        />
      </DocumentPane>
      {message && (
        <div role="alert" className={s.notice}>
          {message}
          <button aria-label="关闭提示" onClick={() => setMessage('')}>
            <X size={16} />
          </button>
        </div>
      )}
      <section className={s.canvas} inert={drawerOpen}>
        <div className={s.sideButton}>
          <button
            className="iconButton"
            aria-controls="writing-documents"
            aria-label="切换文档列表"
            ref={toggle}
            aria-expanded={paneMode === null ? undefined : drawerOpen}
            title="显示或隐藏我的文档"
            onClick={() =>
              setPaneMode(window.innerWidth < 768 ? 'drawer' : paneMode === 'hidden' ? null : 'hidden')
            }
          >
            <PanelLeft size={18} />
          </button>
        </div>
        {id ? (
          error ? (
            <div className="inkEmpty">
              无法打开这篇文档
              <button className="lineButton" onClick={() => open(null)}>
                返回文档列表
              </button>
            </div>
          ) : data?.id === id ? (
            <Draft
              newDraft={newDraft}
              onBack={() => select(null, null)}
              onPreview={() => makeBook({ kind: 'post', id })}
              key={id}
              onCopy={(copy) => {
                void mutate('/api/article/detail?id=' + copy.id, copy, { revalidate: false });
                void mutate(refreshList);
                open(copy.id);
              }}
              article={data}
              userId={userId}
              onDelete={() => discard(id)}
              flush={flush}
            />
          ) : (
            <div className="inkEmpty">
              <Loader2 className="animate-spin" />
            </div>
          )
        ) : (
          <DeskHome
            category={category}
            clearCategory={() => setCategory(null)}
            creating={creating}
            create={() => add(category)}
            makeBook={() => makeBook(category ? { kind: 'folder', id: category } : undefined)}
            open={open}
          />
        )}
      </section>
    </div>
  );
}

function Draft({
  onCopy,
  newDraft,
  onBack,
  onPreview,
  article,
  userId,
  onDelete,
  flush,
}: {
  article: Article;
  onCopy: (copy: Article) => void;
  newDraft: boolean;
  onBack: () => void;
  onPreview: () => void;
  userId: string;
  onDelete: () => void;
  flush: React.MutableRefObject<null | (() => Promise<boolean>)>;
}) {
  const { mutate } = useSWRConfig();
  const { trigger: update } = useUpdateArticle();
  const { trigger: create } = useCreateArticle();
  const confirm = useConfirm();
  // SWR can revalidate in the background. Only advance the version after our own successful save.
  const version = useRef(article.updatedAt);
  const [conflict, setConflict] = useState(false);
  const [copying, setCopying] = useState(false);
  const key = 'ink-writing:' + userId + ':' + article.id;
  const [form, setForm] = useState<Scratch>(() => ({
    title: article.title,
    content: article.content,
    excerpt: article.excerpt || '',
    tags: article.tags.join(', '),
  }));
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(''),
    [panel, setPanel] = useState<'notes' | 'settings' | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [restored, setRestored] = useState<{ draft: Scratch; base?: string } | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);
  const current = useRef(form),
    saved = useRef(form);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const stored = JSON.parse(raw);
        const local = stored.draft ?? stored;
        if (
          ['title', 'content', 'excerpt', 'tags'].every((k) => typeof local?.[k] === 'string') &&
          JSON.stringify(local) !== JSON.stringify(current.current)
        )
          queueMicrotask(() => setRestored({ draft: local, base: stored.base }));
      }
    } catch {
      /* The editor also works without browser storage. */
    }
  }, [key]);
  const cache = useCallback(
    (draft: Scratch) => {
      try {
        sessionStorage.setItem(key, JSON.stringify({ draft, base: version.current }));
      } catch {}
    },
    [key],
  );
  const change = useCallback(
    (patch: Partial<Scratch>) => {
      const next = { ...current.current, ...patch };
      current.current = next;
      setForm(next);
      setDirty(true);
      setError('');
      cache(next);
    },
    [cache],
  );
  const save = useCallback(async () => {
    if (conflict || copying) return false;
    if (saving.current) return saving.current;
    const snapshot = current.current;
    if (saved.current === snapshot) return true;
    if (!snapshot.title.trim()) {
      setError('请输入标题');
      return false;
    }
    setBusy(true);
    const run = async () => {
      try {
        const result = await update({
          ...snapshot,
          id: article.id,
          expectedUpdatedAt: version.current,
          tags: snapshot.tags
            .split(/[,，]/)
            .map((t) => t.trim())
            .filter(Boolean),
        });
        if (!result) throw new Error('save');
        version.current = result.updatedAt;
        saved.current = snapshot;
        void mutate('/api/article/detail?id=' + article.id, result, { revalidate: false });
        void mutate(refreshList);
        if (current.current !== snapshot) {
          cache(current.current);
          return false;
        }
        setDirty(false);
        setError('');
        try {
          sessionStorage.removeItem(key);
        } catch {}
        return true;
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === 409) {
          setConflict(true);
          return false;
        }
        setError('保存失败，请重试');
        return false;
      } finally {
        setBusy(false);
        saving.current = null;
      }
    };
    saving.current = run();
    return saving.current;
  }, [article.id, key, mutate, update, conflict, copying, cache]);

  async function saveCopy() {
    if (copying) return;
    const snapshot = current.current;
    setCopying(true);
    setError('');
    try {
      const copy = await create({
        ...snapshot,
        title: (snapshot.title.trim() || '无标题文档') + '（副本）',
        slug: 'post-' + crypto.randomUUID(),
        tags: snapshot.tags
          .split(/[,，]/)
          .map((t) => t.trim())
          .filter(Boolean),
        categoryId: article.categoryId,
        published: false,
      });
      if (!copy) throw Error();
      if (snapshot !== current.current) {
        void mutate(refreshList);
        setError('已另存副本，保存期间的新改动仍在当前页。');
        return;
      }
      try {
        sessionStorage.removeItem(key);
      } catch {}
      saved.current = snapshot;
      onCopy(copy);
    } catch {
      setError('另存失败，当前内容已保留，请重试。');
    } finally {
      setCopying(false);
    }
  }
  useEffect(() => {
    flush.current = async () => {
      if (article.published && current.current !== saved.current) {
        setError('历史文稿有改动，请先手动保存');
        return false;
      }
      return save();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (current.current !== saved.current) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      flush.current = null;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [flush, save, article.published]);
  useEffect(() => {
    if (!dirty || busy || conflict || error || article.published) return;
    const timer = setTimeout(() => void save(), 1000);
    return () => clearTimeout(timer);
  }, [form, dirty, busy, conflict, error, save, article.published]);
  useEffect(() => {
    function beforeNavigation(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        current.current === saved.current
      )
        return;
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (!link || link.target === '_blank' || link.download || link.closest('[contenteditable]')) return;
      e.preventDefault();
      if (article.published) {
        setError('历史文稿有改动，请先手动保存');
        return;
      }
      void save().then((ok) => {
        if (ok) window.location.assign(link.href);
      });
    }
    document.addEventListener('click', beforeNavigation, true);
    return () => document.removeEventListener('click', beforeNavigation, true);
  }, [article.published, save]);
  useEffect(() => {
    if (!panel) return;
    function closePanel(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (e.target instanceof Element && e.target.closest('#writing-documents')) return;
      setPanel(null);
    }
    window.addEventListener('keydown', closePanel);
    return () => window.removeEventListener('keydown', closePanel);
  }, [panel]);

  return (
    <>
      <div className={s.toolbar}>
        <button className={s.back} onClick={onBack} aria-label="返回博客工作台" title="返回博客工作台">
          <ArrowLeft size={16} />
          <span>工作台</span>
        </button>
        <span className={s.status} role="status" data-dirty={dirty}>
          {busy ? <Loader2 className="animate-spin" size={15} /> : !dirty && <CloudCheck size={16} />}
          {busy ? '保存中' : dirty ? '未保存' : '已同步'}
        </span>
        <button
          className={s.tool}
          disabled={!editor}
          title="引用笔记"
          aria-label="引用笔记"
          aria-pressed={panel === 'notes'}
          onClick={() => setPanel(panel === 'notes' ? null : 'notes')}
        >
          <Quote size={16} />
          <span>引用笔记</span>
        </button>
        <button
          className={s.tool}
          onClick={onPreview}
          disabled={busy}
          aria-label="阅读预览与制作成书"
          title="阅读预览与制作成书"
        >
          <BookOpen size={17} />
          <span>预览成书</span>
        </button>
        <button
          className={s.save}
          onClick={save}
          title="保存 (⌘ S / Ctrl S)"
          disabled={busy || !dirty || conflict}
        >
          保存
        </button>
        <DocumentActions label="文档更多操作">
          <button
            onClick={() =>
              downloadMarkdown(form.title, draftMarkdown(form.title, form.content, window.location.origin))
            }
          >
            <Download size={16} />
            导出 Markdown
          </button>
          <button data-danger="" disabled={busy} onClick={onDelete}>
            <Trash2 size={16} />
            删除文档
          </button>
        </DocumentActions>
      </div>
      {conflict && (
        <div className="rowActions flex-wrap px-5 py-3 bg-secondary text-sm" role="alert">
          <span>其他位置已更新文档，自动保存已暂停。当前修改仍在此页。</span>
          <button className="inkButton" disabled={copying} onClick={saveCopy}>
            {copying ? '另存中…' : '另存为草稿'}
          </button>
          <a
            className="lineButton"
            href={'/admin?draft=' + encodeURIComponent(article.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            查看最新版本 ↗
          </a>
          <button
            className="underline underline-offset-4"
            disabled={copying}
            onClick={async () => {
              if (
                !(await confirm({
                  title: '放弃本地修改？',
                  description: '将重新加载最新版本，本页未保存的修改会丢失。',
                  confirmText: '放弃并加载',
                  variant: 'destructive',
                }))
              )
                return;
              try {
                sessionStorage.removeItem(key);
              } catch {}
              saved.current = current.current;
              window.location.reload();
            }}
          >
            放弃本地修改
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="inkError px-5 py-2">
          {error}
        </p>
      )}
      {restored && (
        <div className="rowActions py-2 px-4 bg-secondary text-sm">
          有未同步的本地内容
          <button
            className="lineButton"
            onClick={() => {
              if (restored.base !== version.current) setConflict(true);
              if (restored.base) version.current = restored.base;
              change(restored.draft);
              setRestored(null);
            }}
          >
            恢复
          </button>
          <button
            onClick={() => {
              sessionStorage.removeItem(key);
              setRestored(null);
            }}
          >
            忽略
          </button>
        </div>
      )}
      <div className={s.stage}>
        <div className={s.paper} data-writing-paper="">
          <TiptapEditor
            content={form.content}
            onEditor={setEditor}
            onChange={(content) => change({ content })}
            placeholder="开始写作…"
            headerContent={
              <>
                <textarea
                  className={s.title}
                  rows={1}
                  aria-label="文档标题"
                  placeholder="输入标题"
                  value={form.title}
                  autoFocus={newDraft}
                  onFocus={(e) => {
                    if (newDraft && form.title === '无标题文档') e.target.select();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                      e.preventDefault();
                      editor?.commands.focus('start');
                    }
                  }}
                  onChange={(e) => change({ title: e.target.value.replace(/[\n\r]+/g, ' ') })}
                />
                <div className={s.meta}>
                  <span>{article.published ? '历史文稿 · 需手动保存' : '草稿'}</span>
                  <span>{editor ? Array.from(editor.getText().replace(/\s/g, '')).length : 0} 字</span>
                  <button
                    aria-expanded={panel === 'settings'}
                    title="编辑摘要和标签"
                    aria-label="摘要和标签"
                    onClick={() => setPanel(panel === 'settings' ? null : 'settings')}
                  >
                    <Tags size={14} />
                    <span className="truncate">{form.tags.trim() || '摘要和标签'}</span>
                  </button>
                </div>
                {panel === 'settings' && (
                  <div className={s.settings}>
                    <label>
                      摘要
                      <textarea
                        className="inkField"
                        rows={2}
                        placeholder="用一两句话概括这篇文档"
                        value={form.excerpt}
                        onChange={(e) => change({ excerpt: e.target.value })}
                      />
                    </label>
                    <label>
                      标签
                      <input
                        className="inkField"
                        value={form.tags}
                        placeholder="用逗号分隔多个标签"
                        onChange={(e) => change({ tags: e.target.value })}
                      />
                    </label>
                    <button onClick={() => setPanel(null)}>收起</button>
                  </div>
                )}
              </>
            }
          />
        </div>
        {panel === 'notes' && editor && (
          <Citations userId={userId} editor={editor} content={form.content} close={() => setPanel(null)} />
        )}
      </div>
    </>
  );
}
function Citations({
  userId,
  editor,
  content,
  close,
}: {
  userId: string;
  editor: Editor;
  content: string;
  close: () => void;
}) {
  const { highlights, isLoading, error, mutate } = useAllHighlights(userId);
  const [query, setQuery] = useState('');
  const notesPanel = useRef<HTMLElement>(null);
  const linked = findLinkedHighlights(content);
  const insert = (n: (typeof highlights)[number], updated = false) => {
    const source =
      updated && n.adopted
        ? { ...n, text: n.adopted.text, book: { title: n.book.title + ' · V' + n.adopted.number } }
        : n;
    editor
      .chain()
      .focus()
      .insertContent([...citationNodes(source), { type: 'paragraph' }])
      .run();
    if (notesPanel.current && getComputedStyle(notesPanel.current).position === 'absolute') close();
  };
  const notes = highlights
    .filter((h) =>
      [h.book.title, h.text, h.note, h.adopted?.text]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => Number(linked.has(b.id)) - Number(linked.has(a.id)));
  return (
    <aside className={s.notes} ref={notesPanel} aria-label="引用笔记">
      <div className="rowBetween">
        <h2>引用笔记</h2>
        <button aria-label="关闭引用" className="iconButton" onClick={close}>
          <X size={17} />
        </button>
      </div>
      <input
        className="inkField w-full my-3"
        type="search"
        aria-label="搜索笔记或资料"
        placeholder="搜索笔记或资料"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {isLoading ? (
        '加载中…'
      ) : error ? (
        <button onClick={() => mutate()}>加载失败，重试</button>
      ) : !notes.length ? (
        query.trim() ? (
          <button className="lineButton" onClick={() => setQuery('')}>
            没有匹配的笔记，清除搜索
          </button>
        ) : (
          <Link className="lineButton" href="/excerpt" target="_blank">
            <BookOpen size={16} />
            读节选，写下想法 ↗
          </Link>
        )
      ) : (
        notes.map((n) => (
          <article key={n.id}>
            <span>{n.book.title}</span>
            <p>{n.text}</p>
            <div className="rowBetween">
              <Link target="_blank" href={'/library/notes/' + n.id}>
                回看笔记 ↗
              </Link>
              {linked.has(n.id) ? (
                <Link target="_blank" href={'/library/changes?book=' + n.bookId}>
                  <Check size={14} />
                  追踪引用
                </Link>
              ) : (
                <button onClick={() => insert(n)}>插入引用</button>
              )}
            </div>
            {n.adopted && (
              <div className="mt-4 border-t border-card-border pt-4">
                <strong>已采用 · V{n.adopted.number}</strong>
                <p>{n.adopted.text}</p>
                <button onClick={() => insert(n, true)}>在光标处插入新版</button>
              </div>
            )}
          </article>
        ))
      )}
    </aside>
  );
}
