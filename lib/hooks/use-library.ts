'use client';

import useSWR, { useSWRConfig } from 'swr';
import useSWRMutation from 'swr/mutation';
import { fetcher, post } from '@/lib/fetcher';
/**
 * Book 类型
 */
export interface Book {
  isPrivate: boolean;
  id: string;
  title: string;
  author: string | null;
  cover: string | null;
  description: string | null;
  format: string;
  originalUrl: string;
  readableUrl: string | null;
  fileSize: number;
  metadata: Record<string, unknown> | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
  progress?: {
    percentage: number;
    lastReadAt: string;
    totalReadTime: number;
  } | null;
}

export interface BookDetail extends Book {
  personalText?: string;
  contents?:import('../collections/types').Contents;
  unavailable?:boolean;
  progress: ReadingProgress | null;
  bookmarks: BookmarkItem[];
  highlights: HighlightItem[];
}

export interface ReadingProgress {
  id: string;
  bookId: string;
  currentLocation: string | null;
  percentage: number;
  lastReadAt: string;
  totalReadTime: number;
  pageNumber?: number | null;
  settingsFingerprint?: string | null;
}

export interface BookmarkItem {
  id: string;
  bookId: string;
  title: string | null;
  location: string;
  note: string | null;
  createdAt: string;
}

export interface HighlightItem {
  id: string;
  bookId: string;
  text: string;
  location: string;
  color: string;
  note: string | null;
  createdAt: string;
}

export interface ReadingSettingsData {
  id: string;
  fontSize: number;
  fontFamily: string;
  lineHeight: number;
  theme: string;
  pageWidth: number;
}

export interface BookListData {
  list: Book[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * 获取书架列表
 */
export function useBookList(search?: string, sort?: string, page = 1, scope: string | null = 'all') {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (sort) params.set('sort', sort);
  params.set('limit', '24');
  params.set('page', String(page));
  if (scope) params.set('scope', scope);

  const { data, error, isLoading, isValidating, mutate } = useSWR<BookListData>(
    scope === null ? null : `/api/library/list?${params.toString()}`,
    fetcher,
    { keepPreviousData: true, revalidateOnFocus: true }
  );

  return {
    books: data?.list || [],
    pagination: data?.pagination,
    // 仅首次加载（无缓存数据）才显示骨架屏，后续搜索/排序变化保持旧数据
    isLoading: isLoading && !data,
    isValidating,
    error,
    mutate,
  };
}

/**
 * 获取书籍详情
 */
export function useBookDetail(id: string | null) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<BookDetail>(
    id ? '/api/library/detail?id=' + encodeURIComponent(id) : null,
    fetcher,
    // On reconnect, the reader retries its unsaved position. A simultaneous
    // detail fetch would remount it at the older server position.
    { revalidateOnMount: true, revalidateOnReconnect: false, dedupingInterval: 0 }
  );

  // Wait for the server to confirm access and the latest saved position
  // before mounting a reader that can write back its current page.
  return { book: error || isValidating ? undefined : data, isLoading: isLoading || isValidating, isValidating, error, mutate };
}

/**
 * 删除书籍
 */
export function useDeleteBook() {
  const { trigger, isMutating } = useSWRMutation(
    '/api/library/delete',
    async (url: string, { arg }: { arg: { id: string } }) => {
      const res = await post(url, arg);
      return res.data;
    }
  );

  return { deleteBook: trigger, isDeleting: isMutating };
}

/**
 * 保存阅读进度
 */
export function useSaveProgress() {
  const { mutate } = useSWRConfig();
  const { trigger } = useSWRMutation(
    '/api/library/progress',
    async (url: string, { arg }: { arg: { bookId: string; currentLocation?: string; percentage?: number; readTimeDelta?: number; pageNumber?: number; settingsFingerprint?: string } }) => {
      const res = await post(url, arg, { keepalive: true });
      if (arg.percentage !== undefined) {
        // A quick return to the shelf must not reuse a pre-save list request.
        void mutate((key) => typeof key === 'string' && key.startsWith('/api/library/list?'));
      }
      return res.data;
    }
  );

  return { saveProgress: trigger };
}

/**
 * 获取阅读设置
 */
export function useReadingSettings() {
  const { data, error, isLoading, mutate } = useSWR<ReadingSettingsData>(
    '/api/library/settings',
    fetcher
  );

  return { settings: data, isLoading, error, mutate };
}

/**
 * 保存阅读设置
 */
export function useSaveReadingSettings() {
  const { trigger } = useSWRMutation(
    '/api/library/settings',
    async (url: string, { arg }: { arg: Partial<ReadingSettingsData> }) => {
      const res = await post(url, arg);
      return res.data;
    }
  );

  return { saveSettings: trigger };
}

/**
 * 书签操作
 */
export function useBookmarks(bookId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<BookmarkItem[]>(
    bookId ? `/api/library/bookmarks?bookId=${bookId}` : null,
    fetcher
  );

  const { trigger: addBookmark } = useSWRMutation(
    '/api/library/bookmarks',
    async (url: string, { arg }: { arg: { bookId: string; title?: string; location: string; note?: string } }) => {
      const res = await post(url, { action: 'add', ...arg });
      return res.data;
    }
  );

  const { trigger: deleteBookmark } = useSWRMutation(
    '/api/library/bookmarks',
    async (url: string, { arg }: { arg: { id: string } }) => {
      const res = await post(url, { action: 'delete', ...arg });
      return res.data;
    }
  );

  return {
    bookmarks: data || [],
    isLoading,
    error,
    mutate,
    addBookmark,
    deleteBookmark,
  };
}

/**
 * 划线笔记操作
 */
export function useHighlights(bookId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<HighlightItem[]>(
    bookId ? `/api/library/highlights?bookId=${bookId}` : null,
    fetcher
  );

  const { trigger: addHighlight } = useSWRMutation(
    '/api/library/highlights',
    async (url: string, { arg }: { arg: { bookId: string; text: string; location: string; color?: string; note?: string } }) => {
      const res = await post<HighlightItem>(url, { action: 'add', ...arg });
      return res.data;
    }
  );

  const { trigger: deleteHighlight } = useSWRMutation(
    '/api/library/highlights',
    async (url: string, { arg }: { arg: { id: string } }) => {
      const res = await post(url, { action: 'delete', ...arg });
      return res.data;
    }
  );

  const { trigger: updateHighlight } = useSWRMutation(
    '/api/library/highlights',
    async (url: string, { arg }: { arg: { id: string; color?: string; note?: string } }) => {
      const res = await post(url, { action: 'update', ...arg });
      return res.data;
    }
  );

  return {
    highlights: data || [],
    isLoading,
    error,
    mutate,
    addHighlight,
    deleteHighlight,
    updateHighlight,
  };
}

/**
 * 全部书籍的高亮笔记（笔记管理页面用）
 */
export interface AllHighlightItem extends HighlightItem {
  adopted?: {text:string;number:number};
  book: {
    id: string;
    title: string;
    author: string | null;
    cover: string | null;
    format: string;
  };
}

export function useAllHighlights(cacheScope?: string) {
  const { data, error, isLoading, mutate } = useSWR<AllHighlightItem[]>(
    cacheScope ? ['/api/library/highlights?all=1', cacheScope] : '/api/library/highlights?all=1',
    (key: string | [string, string]) => fetcher<AllHighlightItem[]>(Array.isArray(key) ? key[0] : key)
  );

  const { trigger: updateHighlight } = useSWRMutation(
    '/api/library/highlights',
    async (url: string, { arg }: { arg: { id: string; color?: string; note?: string } }) => {
      const res = await post(url, { action: 'update', ...arg });
      return res.data;
    }
  );

  const { trigger: deleteHighlight } = useSWRMutation(
    '/api/library/highlights',
    async (url: string, { arg }: { arg: { id: string } }) => {
      const res = await post(url, { action: 'delete', ...arg });
      return res.data;
    }
  );

  return {
    highlights: data || [],
    isLoading,
    error,
    mutate,
    updateHighlight,
    deleteHighlight,
  };
}
