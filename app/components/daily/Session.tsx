'use client';
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, BookMarked, Check, Highlighter, ChevronLeft } from 'lucide-react';
import { pageEnd, type Volume } from '@/lib/journal';
import type { Daily } from './useDaily';
import { useConfirm } from '../ConfirmDialog';
import Panel from './Panel';
import s from './daily.module.css';

type Props = {
  data: Daily;
  volume: Volume;
  limit: number;
  close: () => void;
  openBook: (id: string) => void;
  next?: () => void;
  review?: () => void;
};
function sentences(text: string, base: number) {
  const parts = [];
  let cursor = 0;
  while (cursor < text.length) {
    const match = /[。！？!?]+[”’」]?|\n/.exec(text.slice(cursor));
    const stop = match ? cursor + match.index + match[0].length : text.length;
    const raw = text.slice(cursor, stop);
    if (raw.trim()) parts.push({ text: raw.trim(), at: base + cursor + raw.length - raw.trimStart().length });
    if (raw.includes('\n')) parts.push({ text: '\n', at: base + stop - 1 });
    cursor = stop;
  }
  return parts;
}
export default function Session({ data, volume, limit, close, openBook, next, review }: Props) {
  const confirm = useConfirm();
  const [book, setBook] = useState<Volume>();
  const [at, setAt] = useState(0),
    [stops, setStops] = useState<number[]>([]);
  const [pick, setPick] = useState<{ at: number; text: string } | null>(null);
  const [note, setNote] = useState(''),
    [saved, setSaved] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  const page = useRef<HTMLDivElement>(null),
    since = useRef(0);
  const load = useRef(data.loadVolume);
  const marks = new Map(data.notes.filter((n) => n.bookId === book?.id).map((n) => [n.offset, n]));
  const pending = useRef<Promise<Volume> | null>(null);
  useEffect(() => {
    let ignore = false;
    pending.current ??= load.current(volume);
    pending.current
      .then((item) => {
        if (!ignore) {
          setBook(item);
          setAt(item.at);
          since.current = Date.now();
        }
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [volume]);
  const body = book?.text || '';
  const end = book ? pageEnd(body, book.at, limit) : 0;
  const until = pageEnd(body, at, Math.min(480, end - at));
  function clear() {
    setPick(null);
    setSaved('');
    setError('');
    setNote('');
  }
  // Close at the first visible sentence. Never mark unread text as finished.
  async function pause(exit: () => void) {
    if (!book || done || !page.current || page.current.scrollTop < 20) {
      exit();
      return;
    }
    const container = page.current;
    const top = container.getBoundingClientRect().top;
    const visible = Array.from(container.querySelectorAll<HTMLElement>('[data-offset]')).find(
      (el) => el.getBoundingClientRect().bottom > top,
    );
    const position = Number(visible?.dataset.offset);
    if (!Number.isFinite(position) || position <= at) {
      exit();
      return;
    }
    setBusy(true);
    try {
      const seconds = Math.max(0, Math.min(3600, Math.floor((Date.now() - since.current) / 1000)));
      await data.progress(book, position, seconds);
      exit();
    } catch {
      setError('未能保存当前页，关闭后将从上个书签开始。');
      setBusy(false);
      container.scrollTop = 0;
    }
  }
  async function leave() {
    if (busy) return;
    if (
      note.trim() &&
      !(await confirm({
        title: '放弃未保存的想法？',
        description: '离开阅读后，尚未保存的批注会丢失。',
        confirmText: '放弃并退出',
        cancelText: '继续写',
      }))
    )
      return;
    void pause(close);
  }
  async function record() {
    if (!book || !pick || busy || saved) return;
    setBusy(true);
    try {
      const id = await data.save(
        { kind: 'quote', body: note, quote: pick.text, source: book.title },
        { bookId: book.id, at: pick.at },
      );
      setSaved(id);
      setNote('');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function forward() {
    if (!book || busy || note.trim()) return;
    setBusy(true);
    const seconds = Math.max(0, Math.min(3600, Math.floor((Date.now() - since.current) / 1000)));
    try {
      await data.progress(book, until, seconds);
      data.pace(until - at, seconds);
      clear();
      if (until === end) setDone(true);
      else {
        setStops([...stops, at]);
        setAt(until);
      }
      since.current = Date.now();
      if (page.current) page.current.scrollTop = 0;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="今日阅读" close={leave}>
      {error && (
        <p className={s.alert} role="alert">
          {error}
        </p>
      )}
      {!book && !error && <p className={s.hint}>正在翻到上次读的地方…</p>}
      {book &&
        (done ? (
          <div className={s.finish}>
            <BookMarked size={36} />
            <h2>{end === body.length ? '读完了这一篇' : '书签已停在这里'}</h2>
            <p>
              《{book.title}》 · {Math.round((100 * end) / body.length)}%
            </p>
            <button className={s.primary} onClick={next || review || close}>
              {next ? '读下一篇' : review ? '用 1 分钟回看过去的自己' : '回到今日'}
              <ArrowRight size={16} />
            </button>
            <button className={s.textButton} onClick={() => openBook('')}>
              去看我的书
            </button>
          </div>
        ) : (
          <>
            <div className={s.progress}>
              <i style={{ width: (100 * at) / body.length + '%' }} />
            </div>
            <div ref={page} className={s.reading}>
              <small>
                {volume.id.startsWith('daily-') ? '原创试读' : '我的书架'}　·　点一句话，划线或批注
              </small>
              <h2>{book.title}</h2>
              <div className={s.prose} key={at}>
                {sentences(body.slice(at, until), at).map((line, i) =>
                  line.text === '\n' ? (
                    <span className={s.break} key={i} />
                  ) : (
                    <button
                      key={i}
                      data-offset={line.at}
                      disabled={busy}
                      aria-pressed={pick?.at === line.at}
                      data-marked={marks.get(line.at)?.quote === line.text}
                      onClick={async () => {
                        if (
                          note.trim() &&
                          !(await confirm({
                            title: '更换划线？',
                            description: '更换划线将丢弃本次尚未保存的批注。',
                            confirmText: '重新选择',
                            cancelText: '继续写',
                          }))
                        )
                          return;
                        clear();
                        if (pick?.at !== line.at) {
                          setPick(line);
                          const existing = marks.get(line.at);
                          if (existing && existing.quote === line.text) setSaved(existing.id);
                        }
                      }}
                    >
                      {line.text}
                    </button>
                  ),
                )}
              </div>
            </div>
            <div className={s.readerFooter}>
              {pick &&
                (saved ? (
                  <div className={s.spread}>
                    <span>
                      <Check size={16} /> 已收进我的书
                    </span>
                    <button
                      className={s.textButton}
                      onClick={() => void pause(() => openBook(saved))}
                      disabled={busy}
                    >
                      翻到背面 <ArrowRight size={15} />
                    </button>
                  </div>
                ) : (
                  <form
                    className={s.row}
                    onSubmit={(e) => {
                      e.preventDefault();
                      record();
                    }}
                  >
                    <input
                      maxLength={1000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="写一句想法（可选）"
                      aria-label="阅读批注"
                      disabled={busy}
                    />
                    <button className={s.primary} disabled={busy || pick.text.length > 6000}>
                      <Highlighter size={16} />
                      保存划线
                    </button>
                  </form>
                ))}
              <div className={s.spread}>
                {stops.length ? (
                  <button
                    className={s.textButton}
                    disabled={busy || !!note.trim()}
                    onClick={() => {
                      clear();
                      setAt(stops[stops.length - 1]);
                      setStops(stops.slice(0, -1));
                      since.current = Date.now();
                      if (page.current) page.current.scrollTop = 0;
                    }}
                  >
                    <ChevronLeft size={16} />
                    上一页
                  </button>
                ) : data.userId && !note.trim() ? (
                  <Link className={s.textButton} href={'/library/read/' + book.id}>
                    完整阅读器
                  </Link>
                ) : (
                  <small>{data.userId ? '先保存批注再翻页' : '访客记录仅在本机保存'}</small>
                )}
                <button disabled={busy || !!note.trim()} className={s.textButton} onClick={forward}>
                  {until < end ? '下一页' : end === body.length ? '读完这篇' : '读到这里，存书签'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </>
        ))}
    </Panel>
  );
}
