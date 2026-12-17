'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  BookOpen,
  BookPlus,
  Bookmark,
  Search,
  X,
  LayoutGrid,
  List,
  Loader2,
  Info,
  CheckCircle2,
  XCircle,
  Plus,
  ArrowUpRight,
  LockKeyhole,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useBookList, useDeleteBook } from '@/lib/hooks/use-library';
import { validLink } from '@/lib/journal';
import { useConfirm } from '../components/ConfirmDialog';
import { useDaily } from '../components/daily/useDaily';
import SavedItems from '../components/daily/SavedItems';
import BookmarkDialog from './BookmarkDialog';
import DocumentDialog from './DocumentDialog';
import ReadingSpot from './ReadingSpot';
import ShelfBooks, { accountBook, localBook, type ShelfBook } from './ShelfBooks';
import s from './library.module.css';

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

function Toast({ toast, onRemove }: { toast: ToastItem; onRemove: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onRemove, 4000);
    return () => clearTimeout(timer);
  }, [onRemove]);

  const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? XCircle : Info;
  const colors =
    toast.type === 'success'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
      : toast.type === 'error'
        ? 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200'
        : 'bg-blue-500/10 border-blue-500/30 text-blue-700';

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-sm shadow-lg ${colors} animate-in slide-in-from-top-2 fade-in duration-300`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="text-sm font-medium flex-1">{toast.message}</span>
      <button
        aria-label="关闭提示"
        onClick={onRemove}
        className="opacity-50 hover:opacity-100 transition-opacity"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function LibraryPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sort, setSort] = useState('recent');

  const [addingLink, setAddingLink] = useState(false);
  const [hiddenLink, setHiddenLink] = useState('');
  const [linksOpen, setLinksOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [page, setPage] = useState(1);
  const confirm = useConfirm();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const guest = status === 'unauthenticated';
  const uploadBook = useSearchParams().get('upload') === 'book';
  const journal = useDaily(userId);
  const scope = userId ? 'all' : null;
  const results = useBookList(debouncedSearch, sort, page, scope);
  const latest = useBookList('', 'recent', 1, scope);
  const { deleteBook } = useDeleteBook();

  useEffect(() => {
    if (uploadBook && guest)
      router.replace('/login?callbackUrl=' + encodeURIComponent('/library?upload=book'));
  }, [router, uploadBook, guest]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), search.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const addToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, message }]);
  }, []);
  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const localBooks = guest
    ? [...journal.books]
        .sort((a, b) => b.last.localeCompare(a.last) || b.added.localeCompare(a.added))
        .map(localBook)
    : [];
  const source = guest ? localBooks : latest.books.map(accountBook);
  const recent =
    source.find((b) => b.percentage !== undefined && b.percentage < 100) ??
    source.find((b) => b.percentage === undefined) ??
    source[0];
  const query = linksOpen ? linkSearch : search;
  const term = query.trim().toLowerCase();
  const links = journal.entries.filter((e) => e.kind === 'link' && e.url && validLink(e.url));
  const hiddenByFilter = hiddenLink && term && !hiddenLink.includes(term);
  const matchedLinks = links.filter((e) => [e.body, e.url].join(' ').toLowerCase().includes(term));
  const matchedBooks = localBooks.filter((b) => b.title.toLowerCase().includes(term));
  if (sort === 'title') matchedBooks.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  if (sort === 'added') matchedBooks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const books = guest ? matchedBooks : results.books.map(accountBook);
  const loading = status === 'loading' || (guest || linksOpen ? !journal.ready : results.isLoading);
  const error = guest || linksOpen ? journal.error : results.error;
  const searching = !linksOpen && !guest && (search.trim() !== debouncedSearch || results.isValidating);
  const count = guest ? localBooks.length : latest.pagination?.total;
  const matches = linksOpen ? matchedLinks.length : guest ? matchedBooks.length : results.pagination?.total;
  const totalPages = results.pagination?.totalPages ?? 1;

  function retryLoading() {
    if (journal.error) void journal.retry();
    if (guest) return;
    if (results.error) void results.mutate();
    if (latest.error && (debouncedSearch || sort !== 'recent' || page !== 1)) void latest.mutate();
  }

  function changeQuery(value: string) {
    if (linksOpen) {
      setLinkSearch(value);
      setHiddenLink('');
    } else {
      setSearch(value);
      setPage(1);
    }
  }
  function clearSearch() {
    changeQuery('');
    searchInput.current?.focus();
  }
  function personalImport() {
    if (userId) setImporting(true);
    else router.push('/login?callbackUrl=' + encodeURIComponent('/library?upload=book'));
  }

  async function remove(book: ShelfBook) {
    if (deletingId) return;
    const confirmed = await confirm({
      title: guest ? '移除本地文章？' : '删除这本书？',
      description: guest
        ? '《' + book.title + '》和阅读进度将从本机移除。已保存的笔记会保留。'
        : '《' +
          book.title +
          '》的正文或 PDF、进度、书签、划线及对应回答会一并删除。博客原稿、独立草稿和追踪版本仍会保留。此操作不可撤销。',
      variant: 'destructive',
      confirmText: guest ? '移除文章' : '删除书籍',
    });
    if (!confirmed) return;
    setDeletingId(book.id);
    try {
      if (guest) {
        journal.local((j) => {
          j.books = j.books.filter((v) => v.id !== book.id);
          j.entries = j.entries.filter((e) => e.kind !== 'read' || e.bookId !== book.id);
        });
      } else {
        await deleteBook({ id: book.id });
        if (debouncedSearch || sort !== 'recent' || page !== 1) void latest.mutate();
        if (books.length === 1 && page > 1) setPage(page - 1);
        else void results.mutate();
      }
      addToast('success', '《' + book.title + '》已' + (guest ? '移除' : '删除'));
    } catch {
      addToast('error', '删除失败，请重试');
    } finally {
      setDeletingId(null);
    }
  }

  if (journal.locked)
    return (
      <div className="desk">
        <div className="inkEmpty" role="alert">
          登录状态已改变，请刷新后重新打开书架。
          <button className="lineButton" onClick={() => location.reload()}>
            刷新页面
          </button>
        </div>
      </div>
    );

  const placeholder = linksOpen ? '搜索标题或网址' : guest ? '搜索本机文章' : '搜索书名或作者';
  return (
    <div className={s.library}>
      <div className={s.head}>
        <div>
          <h1 className="inkHeading">私人书架</h1>
          <div className={s.privacy}>
            <LockKeyhole size={14} />
            {guest ? '访客资料仅保存在此浏览器' : '仅自己可见 · 资料和进度随账号同步'}
            <Link href="/privacy#books">
              存储说明 <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
        <div className={s.headActions}>
          <Link className="lineButton" href="/admin?bind=1">
            <BookPlus size={17} />
            博客成书
          </Link>
          <button className="inkButton" onClick={personalImport}>
            <Plus size={17} />
            导入我的书
          </button>
        </div>
      </div>
      {userId && (importing || uploadBook) && (
        <DocumentDialog
          mode="personal"
          owner={userId}
          startWithFile
          onClose={() => {
            setImporting(false);
            if (uploadBook) router.replace('/library', { scroll: false });
          }}
          onSuccess={(id) => {
            setImporting(false);
            void latest.mutate();
            if (debouncedSearch || sort !== 'recent' || page !== 1) void results.mutate();
            if (uploadBook) router.replace('/library/read/' + id);
            else router.push('/library/read/' + id);
          }}
        />
      )}
      {addingLink && (
        <BookmarkDialog
          journal={journal}
          close={() => setAddingLink(false)}
          saved={(title, url) => {
            setAddingLink(false);
            const savedText = [title, url].join(' ').toLowerCase();
            setHiddenLink(savedText);
            if (!term || savedText.includes(term)) addToast('success', '已添加到收藏链接');
          }}
        />
      )}
      <ReadingSpot
        guest={!userId}
        recent={recent}
        loading={status === 'loading' || (guest ? !journal.ready && !journal.error : latest.isLoading)}
      />

      <div className={s.tools}>
        <div className={s.tabs} role="group" aria-label="书架内容">
          <button aria-pressed={!linksOpen} onClick={() => setLinksOpen(false)}>
            {guest ? '本机文章' : '我的资料'}
            {count !== undefined && <small>{count}</small>}
          </button>
          <button aria-pressed={linksOpen} onClick={() => setLinksOpen(true)}>
            收藏链接{journal.ready && <small>{links.length}</small>}
          </button>
          {guest && !linksOpen && localBooks.length > 0 && (
            <Link href="/?collect=article" className={s.paste}>
              <Plus size={15} />
              粘贴文章
            </Link>
          )}
        </div>
        <div className={s.options}>
          <div className={s.search}>
            {searching ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />}
            <input
              ref={searchInput}
              type="search"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
            />
            {query && (
              <button aria-label="清除搜索" onClick={clearSearch}>
                <X size={15} />
              </button>
            )}
          </div>
          {linksOpen ? (
            <button onClick={() => setAddingLink(true)} className={s.addLink}>
              <Bookmark size={15} />
              添加收藏
            </button>
          ) : (
            <>
              <select
                aria-label="排序"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="recent">最近阅读</option>
                <option value="added">最近添加</option>
                <option value="title">按标题</option>
              </select>
              <div className={s.view} role="group" aria-label="显示方式">
                <button
                  aria-label="网格视图"
                  title="网格视图"
                  aria-pressed={view === 'grid'}
                  onClick={() => setView('grid')}
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  aria-label="列表视图"
                  title="列表视图"
                  aria-pressed={view === 'list'}
                  onClick={() => setView('list')}
                >
                  <List size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="sr-only" role="status">
        {searching ? '搜索中…' : term && matches !== undefined ? '找到 ' + matches + ' 个结果' : ''}
      </div>
      {linksOpen && hiddenByFilter && (
        <p className="inkHint my-3" role="status">
          已收藏，当前搜索条件下不可见。{' '}
          <button className="underline underline-offset-4" onClick={clearSearch}>
            清除筛选并查看
          </button>
        </p>
      )}
      {error ? (
        <div role="alert" className="inkEmpty">
          {guest || linksOpen ? journal.error : '资料加载失败'}
          <button className="lineButton" onClick={retryLoading} disabled={!guest && !linksOpen && searching}>
            {!guest && !linksOpen && searching ? '正在重试…' : '重试'}
          </button>
        </div>
      ) : loading || (searching && !books.length) ? (
        <div className="inkEmpty">
          <Loader2 className="animate-spin" aria-label="加载中" />
        </div>
      ) : !(linksOpen ? matchedLinks.length : books.length) ? (
        <div className={s.empty}>
          {linksOpen ? <Bookmark size={25} /> : <BookOpen size={27} />}
          <h2>
            {term
              ? '没有匹配的' + (linksOpen ? '链接' : '资料')
              : linksOpen
                ? '还没有收藏链接'
                : guest
                  ? '还没有本机文章'
                  : '还没有资料'}
          </h2>
          {term ? (
            <button onClick={clearSearch}>清除关键词</button>
          ) : linksOpen ? (
            <button onClick={() => setAddingLink(true)}>收藏第一个链接</button>
          ) : guest ? (
            <Link href="/?collect=article">粘贴一篇文章开始阅读</Link>
          ) : page > 1 ? (
            <button onClick={() => setPage(1)}>返回第一页</button>
          ) : (
            <button onClick={personalImport}>导入第一本书</button>
          )}
        </div>
      ) : linksOpen ? (
        <SavedItems links={matchedLinks} />
      ) : (
        <ShelfBooks
          books={books}
          view={view}
          guest={guest}
          busy={searching}
          deleting={!!deletingId}
          remove={remove}
        />
      )}
      {!linksOpen && !guest && totalPages > 1 && (
        <div className={s.pager}>
          <button disabled={page <= 1 || searching} onClick={() => setPage(page - 1)}>
            <ChevronLeft size={15} />
            上一页
          </button>
          {page} / {totalPages}
          <button disabled={page >= totalPages || searching} onClick={() => setPage(page + 1)}>
            下一页
            <ChevronRight size={15} />
          </button>
        </div>
      )}
      {toasts.length > 0 && (
        <div
          role="status"
          className="fixed top-20 right-4 z-200 flex flex-col gap-2 w-[min(380px,90vw)] break-words"
        >
          {toasts.map((toast) => (
            <Toast key={toast.id} toast={toast} onRemove={() => removeToast(toast.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
