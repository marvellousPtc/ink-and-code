'use client';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useSWRConfig } from 'swr';
import { readApiResponse } from '@/lib/fetcher';
import {
  dayKey,
  validateCreation,
  type Entry,
  type Creation,
  type Journal,
  type Volume,
} from '@/lib/journal';
import { samples } from '@/lib/journal-samples';

const guestKey = 'ink:daily:guest:v1';
class AccountChanged extends Error {
  constructor() {
    super('登录状态已改变，请刷新页面');
  }
}
function guestBook(): Journal {
  const saved = JSON.parse(localStorage.getItem(guestKey) || 'null');
  return saved || { entries: [], books: [] };
}
async function request<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    cache: 'no-store',
    ...(body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  });
  if (r.status === 401) throw new AccountChanged();
  return (await readApiResponse<T>(r)).data;
}

export function useDaily(userId?: string) {
  const [journal, setJournal] = useState<Journal>({ books: [], entries: [] });
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false),
    [error, setError] = useState('');
  const [speed, setSpeed] = useState(260);
  const { mutate } = useSWRConfig();
  const current = useRef(0);
  const speedKey = 'ink:pace:' + (userId || 'guest');
  const refresh = useCallback(async () => {
    const version = ++current.current;
    try {
      const snapshot = userId ? await request<Journal & { userId: string }>('/api/journal') : guestBook();
      if (version !== current.current) return;
      if (!Array.isArray(snapshot?.entries) || !Array.isArray(snapshot?.books)) {
        throw Error('记录读取不完整，请稍后重试');
      }
      if (userId && (!('userId' in snapshot) || snapshot.userId !== userId)) throw new AccountChanged();
      setError('');
      setJournal(snapshot);
      setReady(true);
    } catch (error) {
      if (version !== current.current) return;
      if (error instanceof AccountChanged) {
        setJournal({ books: [], entries: [] });
        setReady(false);
        setLocked(true);
      }
      throw error;
    }
  }, [userId]);
  const loadJournal = useCallback(() => {
    return refresh().catch(() => {
      setError(userId ? '暂时无法读取个人记录，请稍后重试' : '无法读取浏览器存储，请允许本地存储后重试');
    });
  }, [refresh, userId]);
  function retry() {
    setError('');
    return loadJournal();
  }
  useEffect(() => {
    function load() {
      void loadJournal();
      try {
        const n = Number(localStorage.getItem(speedKey));
        if (n >= 90 && n <= 800) setSpeed(n);
      } catch {}
    }
    load();
    const onShow = () => {
      if (!document.hidden) load();
    };
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('pageshow', load);
    if (!userId) window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('pageshow', load);
      window.removeEventListener('storage', load);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [loadJournal, speedKey, userId]);
  function local(change: (snapshot: Journal) => void) {
    if (userId) throw Error('此操作只适用于本地体验');
    const snapshot = guestBook();
    change(snapshot);
    try {
      localStorage.setItem(guestKey, JSON.stringify(snapshot));
    } catch {
      throw Error('本机空间不足或禁止存储，请先导出记录。');
    }
    setJournal(snapshot);
  }
  function post(body: Record<string, unknown>) {
    return request<{ id: string }>('/api/journal', { ...body, userId });
  }
  async function sync() {
    await refresh();
    void mutate(
      (k) => typeof k === 'string' && (k.startsWith('/api/library/') || k.startsWith('/api/article/list')),
    );
  }
  async function save(data: Creation, mark?: { bookId: string; at: number }) {
    const entry = validateCreation(data);
    if (!entry) throw Error('请检查内容或网址');
    const id = crypto.randomUUID();
    if (!userId) {
      local((snapshot) =>
        snapshot.entries.unshift({
          ...entry,
          id,
          date: new Date().toISOString(),
          bookId: mark?.bookId,
          offset: mark?.at,
        }),
      );
      return id;
    }
    const saved = mark
      ? await request<{ id: string }>('/api/library/highlights', {
          action: 'add',
          bookId: mark.bookId,
          text: entry.quote,
          note: entry.body,
          location: 'text:' + mark.at,
          color: 'yellow',
          owner: userId,
        })
      : await post({ action: 'save', entry, requestId: id });
    await sync();
    return (mark ? 'h-' : '') + saved.id;
  }
  async function remove(id: string) {
    if (userId) {
      await post({ action: 'delete', id });
      await sync();
    } else
      local((j) => {
        j.entries = j.entries.filter((e) => e.id !== id && e.parent !== id);
      });
  }
  async function draft(id: string) {
    const postId = await post({ action: 'draft', id });
    window.location.assign('/admin?draft=' + encodeURIComponent(postId.id));
  }
  async function addText(title: string, text: string) {
    if (!title.trim() || !text.trim()) throw Error('请填写标题和正文');
    if (!userId) {
      const volume: Volume = {
        id: crypto.randomUUID(),
        text,
        title: title.trim(),
        size: text.length,
        added: new Date().toISOString(),
        at: 0,
        last: '',
      };
      local((j) => j.books.unshift(volume));
      return volume;
    }
    const data = new FormData();
    data.set('title', title);
    data.set('file', new File([text], 'article.txt', { type: 'text/plain' }));
    data.set('owner', userId);
    data.set('purpose', 'private-reading');
    const res = await fetch('/api/library/personal', { method: 'POST', body: data });
    if (res.status === 401) throw new AccountChanged();
    const result = await readApiResponse<{ id: string }>(res);
    await sync();
    return {
      title,
      id: result.data.id,
      size: text.length,
      added: new Date().toISOString(),
      at: 0,
      last: '',
    } as Volume;
  }
  async function loadVolume(v: Volume): Promise<Volume> {
    if (!userId) {
      if (v.id.startsWith('daily-') && !guestBook().books.some((b) => b.id === v.id))
        local((j) => j.books.unshift(v));
      return v;
    }
    const real = v.id.startsWith('daily-') ? await addText(v.title, v.text!) : v;
    const item = await request<{
      personalText: string;
      progress?: { currentLocation: string; percentage: number };
    }>('/api/library/detail?id=' + encodeURIComponent(real.id));
    const text = item.personalText;
    if (!text) throw Error('无法读取这篇内容，请到书架查看原文');
    const loc = item.progress?.currentLocation || '';
    const at = loc.startsWith('char:') ? Number(loc.slice(5)) : real.at;
    return { ...real, at: at >= text.length ? 0 : at, text, size: text.length };
  }
  async function progress(v: Volume, at: number, seconds: number) {
    const now = new Date().toISOString();
    if (userId) {
      await request('/api/library/progress', {
        bookId: v.id,
        currentLocation: 'char:' + at,
        percentage: (at * 100) / v.size,
        readTimeDelta: seconds,
        owner: userId,
      });
      await sync();
    } else
      local((j) => {
        const book = { ...v, at, last: now };
        j.books = [book, ...j.books.filter((b) => b.id !== v.id)];
        const id = 'read:' + v.id + ':' + dayKey(now);
        if (!j.entries.some((e) => e.id === id))
          j.entries.unshift({ kind: 'read', id, date: now, body: v.title, bookId: v.id });
      });
  }
  function pace(count: number, seconds: number) {
    if (count < 80 || seconds < 10) return;
    const measured = (60 * count) / seconds;
    if (measured < 90 || measured > 800) return;
    const next = Math.round(speed * 0.7 + measured * 0.3);
    setSpeed(next);
    try {
      localStorage.setItem(speedKey, String(next));
    } catch {}
  }
  const { books, entries } = journal;
  const remaining = books.some((b) => b.at < b.size && !b.id.startsWith('daily-'));
  const queue = remaining
    ? books
    : [...books, ...samples.filter((s) => !books.some((b) => b.id === s.id || b.title === s.title))];
  const notes = entries.filter((e) => ['note', 'link', 'quote'].includes(e.kind));
  const threads = new Map<string, Entry[]>();
  for (const item of entries) {
    if (item.parent) {
      if (!threads.has(item.parent)) threads.set(item.parent, []);
      threads.get(item.parent)!.push(item);
    }
  }
  function answers(e: Entry) {
    return (threads.get(e.id) || []).slice().reverse();
  }
  return {
    userId,
    locked,
    ready,
    error,
    speed,
    queue,
    books,
    entries,
    notes,
    answers,
    save,
    remove,
    draft,
    addText,
    loadVolume,
    progress,
    pace,
    refresh,
    retry,
    local,
  };
}
export type Daily = ReturnType<typeof useDaily>;
