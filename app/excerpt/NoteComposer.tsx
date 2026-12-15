'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Highlighter,
  Undo2,
} from 'lucide-react';
import { useSWRConfig } from 'swr';
import {
  readings,
  noteText,
  parseFirstNote,
  type FirstNote,
  type NoteRef,
  type Reading,
} from '@/lib/first-note';
import { downloadMarkdown } from '@/lib/download';
import WriteFromNote from '../components/WriteFromNote';
import Scene from '../together/Scene';
import UseNote from '../components/home/UseNote';
import s from '../components/home/home.module.css';
import n from '../components/home/first-note.module.css';

type Props = { signedIn: boolean; reading: Reading; resume: boolean };

export default function NoteComposer({ signedIn, reading, resume }: Props) {
  const { mutate } = useSWRConfig();
  const [line, setLine] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [note, setNote] = useState<FirstNote | null>(null);
  const [saved, setSaved] = useState<NoteRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const spread = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const book = readings[reading];
  const step = note ? 2 : line === null ? 0 : 1;
  const thought = line === null ? '' : (drafts[line] ?? '');
  // Keep notes from the former story attached to their original excerpts.
  const cache = 'ink:first-note:' + (reading === 'story' ? 'story:v2' : reading);
  const loginHref = '/login?callbackUrl=' + encodeURIComponent('/excerpt?resume=note&read=' + reading);

  // Only hand off a completed note in this tab. A login callback never
  // writes to an account until the reader confirms the restored content.
  useEffect(() => {
    if (!resume && signedIn) return;
    let pending: FirstNote | null = null;
    try {
      pending = parseFirstNote(JSON.parse(sessionStorage.getItem(cache) || 'null'));
    } catch {
      /* optional storage */
    }
    if (!pending || pending.reading !== reading) return;
    const restored = pending;
    queueMicrotask(() => {
      setLine(restored.line);
      setDrafts(book.lines.map((_, i) => (i === restored.line ? restored.thought : '')));
      setNote(restored);
      if (resume) focusStep();
    });
  }, [cache, reading, book, resume, signedIn]);

  function focusStep(writing = false) {
    requestAnimationFrame(() => {
      const target = writing ? input.current : page.current;
      target?.focus({ preventScroll: true });
      // Keep the book cover in view if it fits. With the keyboard open,
      // prioritize the current prompt and its input.
      const height = window.visualViewport?.height ?? window.innerHeight;
      const card = spread.current;
      const panel = card && card.offsetHeight + 110 <= height ? card : page.current;
      const bounds = panel?.getBoundingClientRect();
      if (bounds && (bounds.top < 68 || bounds.bottom > height - 12))
        panel?.scrollIntoView({ block: 'start' });
    });
  }
  function forget() {
    try {
      sessionStorage.removeItem(cache);
    } catch {
      /* optional storage */
    }
  }
  function remember(value: FirstNote) {
    try {
      sessionStorage.setItem(cache, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  function finish() {
    const entry = parseFirstNote({ reading, line, thought });
    if (!entry) return;
    const needsCache = !signedIn || resume;
    setError(needsCache && !remember(entry) ? '当前无法暂存笔记。离开前请复制或下载。' : '');
    setNote(entry);
    setCopied(false);
    focusStep();
  }
  function back(next: number | null) {
    setError('');
    if (saved) setDrafts([]);
    setSaved(null);
    setNote(null);
    setLine(next);
    forget();
    focusStep(next !== null);
  }
  async function save() {
    if (!note || busy) return;
    if (!signedIn) {
      if (!remember(note)) {
        setError('此浏览器无法暂存笔记。请先复制或下载，再登录。');
        return;
      }
      window.location.assign(loginHref);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/library/first-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.id) throw new Error(result.message || '保存失败，请重试');
      setSaved(result.data);
      forget();
      void mutate((key) => {
        const route = Array.isArray(key) ? key[0] : key;
        return typeof route === 'string' && route.startsWith('/api/library/');
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接中断，请重试');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.home}>
      <section className={n.composer}>
        <h1>写下读后感</h1>
        <div id="excerpt" className={n.spread} ref={spread}>
          <div className={n.cover} data-story={reading === 'story'}>
            {reading === 'story' && <Scene scene="station" />}
            <span>
              <BookOpen size={16} />
              原文节选
            </span>
            <h2>{book.title}</h2>
          </div>
          <div className={n.page} ref={page} tabIndex={-1}>
            <ol className={n.steps} aria-label="写读后感">
              {['划一句', '写想法', '得到笔记'].map((label, i) => (
                <li key={label} aria-current={step === i ? 'step' : undefined} data-done={i < step}>
                  <span>{i < step ? <Check size={14} /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
            <div key={step} className={n.content}>
              {line === null ? (
                <div>
                  <h2>选一句打动你的话</h2>
                  <div className={n.lines}>
                    {book.lines.map((text, i) => (
                      <button
                        type="button"
                        key={text}
                        aria-label={'划下「' + text + '」'}
                        onClick={() => {
                          setLine(i);
                          setError('');
                          focusStep(true);
                        }}
                      >
                        <span>
                          <mark>{text}</mark>
                        </span>
                        <Highlighter size={18} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : !note ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    finish();
                  }}
                >
                  <blockquote>
                    <mark>{book.lines[line]}</mark>
                  </blockquote>
                  <label htmlFor="thought">{book.prompts[line]}</label>
                  <textarea
                    id="thought"
                    ref={input}
                    rows={3}
                    maxLength={500}
                    placeholder="用自己的话写一句…"
                    value={thought}
                    onChange={(e) => {
                      const values = drafts.slice();
                      values[line] = e.target.value;
                      setDrafts(values);
                    }}
                  />
                  <div className={n.row}>
                    <button type="button" className={n.plain} onClick={() => back(null)}>
                      <Undo2 size={16} />
                      换一句
                    </button>
                    <button type="submit" className={n.primary} disabled={!thought.trim()}>
                      生成笔记
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className={n.result} aria-live="polite">
                    <h2>{saved ? '已保存到我的笔记' : '你的读书笔记'}</h2>
                    <p>{note.thought}</p>
                    <blockquote>
                      <mark>{book.lines[note.line]}</mark>
                    </blockquote>
                    <cite>——《{book.title}》</cite>
                  </div>
                  <div className={n.row}>
                    <div className={n.tools}>
                      <button type="button" disabled={busy} onClick={() => back(saved ? null : note.line)}>
                        {saved ? '再写一条' : '修改'}
                      </button>
                      <button
                        type="button"
                        aria-label={copied ? '已复制' : '复制笔记'}
                        title={copied ? '已复制' : '复制笔记'}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(noteText(note));
                            setCopied(true);
                            setError('');
                          } catch {
                            setError('无法访问剪贴板，请选中文字复制，或下载笔记。');
                          }
                        }}
                      >
                        {copied ? <Check size={18} /> : <Copy size={17} />}
                      </button>
                      <button
                        type="button"
                        title="下载笔记"
                        aria-label="下载笔记"
                        onClick={() => downloadMarkdown(book.title, noteText(note))}
                      >
                        <Download size={18} />
                      </button>
                    </div>
                    {saved ? (
                      <WriteFromNote className={n.primary} noteId={saved.id} />
                    ) : (
                      <button type="button" disabled={busy} className={n.primary} onClick={save}>
                        {busy ? '保存中…' : signedIn ? '保存到我的笔记' : '登录保存笔记'}
                        <ArrowRight size={17} />
                      </button>
                    )}
                  </div>
                  <div className={n.follow}>
                    {saved ? (
                      <Link href={'/library/notes/' + saved.id}>
                        查看原文和笔记
                        <ArrowUpRight size={15} />
                      </Link>
                    ) : (
                      <span>
                        {copied
                          ? '笔记已复制'
                          : signedIn
                            ? '保存后，原文和笔记仅自己可见'
                            : error
                              ? '未登录'
                              : '未登录，仅暂存在此标签页'}
                      </span>
                    )}
                    <a href="#use">
                      这条笔记怎么用 <ArrowDown size={14} />
                    </a>
                  </div>
                </>
              )}
              {error && (
                <p className={n.error} role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
      <UseNote key={note ? JSON.stringify(note) : reading} note={note} reading={reading} saved={saved} />
    </div>
  );
}
