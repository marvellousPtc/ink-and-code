'use client';
import { useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react';
import WriteFromNote from '../WriteFromNote';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Highlighter, X, Check, ArrowUpRight } from 'lucide-react';
import type { BookDetail, HighlightItem, ReadingSettingsData } from '@/lib/hooks/use-library';

const colors: Record<string, string> = {
  yellow: '#ffdf82',
  green: '#a1ebc7',
  pink: '#ffb6cf',
  purple: '#cebaff',
  blue: '#a2d6ff',
};

// Persist a UTF-16 offset in the original text. Wrapping and inline marks can
// differ on the next device, so a scroll percentage is only a fallback.
function textPosition(article: HTMLElement, top: number) {
  const box = article.getBoundingClientRect();
  if (box.top > top || box.bottom <= top) return null;
  const x = box.left + 3;
  const caret = document.caretPositionFromPoint?.(x, top);
  const range = caret ? null : document.caretRangeFromPoint?.(x, top);
  const target = caret?.offsetNode ?? range?.startContainer;
  if (!target || !article.contains(target)) return null;
  const nodes = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  let offset = caret?.offset ?? range?.startOffset ?? 0;
  while (nodes.nextNode()) {
    if (nodes.currentNode === target) return 'char:' + offset;
    offset += (nodes.currentNode as Text).length;
  }
  return null;
}

function restoreTextPosition(article: HTMLElement, location: string, top: number) {
  if (!/^char:\d+$/.test(location)) return false;
  let offset = Number(location.slice(5));
  const nodes = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const text = nodes.currentNode as Text;
    if (offset < text.length) {
      const range = document.createRange();
      range.setStart(text, offset);
      range.setEnd(text, offset + 1);
      const box = range.getBoundingClientRect();
      if (!box.height) return false;
      const scroller = article.closest('[data-reading-scroll]');
      if (!scroller) return false;
      scroller.scrollTop += box.top - top + box.height / 2;
      return true;
    }
    offset -= text.length;
  }
  return false;
}

interface Props {
  book: BookDetail;
  highlights: HighlightItem[];
  settings: ReadingSettingsData;
  add: (text: string, location: string, color: string, note: string) => Promise<string | undefined>;
  progress: (pct: number, location?: string) => void;
  register: (go: (location: string) => void) => void;
}
export default function PersonalReader({ book, highlights, settings, add, progress, register }: Props) {
  const container = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ start: number; text: string } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');
  const text = book.personalText ?? '';
  const targetId = useSearchParams().get('note');
  const target = highlights.find((h) => h.id === targetId);
  const lastScroll = useRef<number | null>(null);
  const moved = useRef(false);
  const ranges = useMemo(() => {
    const marks = highlights
      .map((h) => ({ ...h, start: Number(h.location.replace(/^text:/, '')) }))
      .sort((a, b) => a.start - b.start || Number(b.id === targetId) - Number(a.id === targetId));
    const cuts = new Set([0, text.length]);
    const headings = new Map<number, string>();
    for (const part of book.contents || []) {
      headings.set(part.offset, part.title);
      cuts.add(part.offset);
      cuts.add(part.offset + part.title.length);
    }
    let end = 0;
    const active = marks.filter((h) => {
      if (!Number.isInteger(h.start) || h.start < end || !text.startsWith(h.text, h.start)) return false;
      end = h.start + h.text.length;
      cuts.add(h.start);
      cuts.add(end);
      return true;
    });
    const offsets = [...cuts].sort((a, b) => a - b);
    let current = 0,
      headingEnd = 0;
    return offsets.slice(0, -1).map((start, i) => {
      const value = text.slice(start, offsets[i + 1]);
      if (headings.has(start)) headingEnd = start + headings.get(start)!.length;
      while (active[current] && active[current].start + active[current].text.length <= start) current++;
      const h = active[current];
      const section =
        h && h.start <= start ? (
          <mark
            data-start={h.start}
            key={'m' + start}
            title={h.note || '查看笔记'}
            style={{ background: colors[h.color] || colors.yellow, color: '#18191a', borderRadius: 3 }}
          >
            <Link href={'/library/notes/' + h.id}>{value}</Link>
          </mark>
        ) : (
          value
        );
      return start < headingEnd ? (
        <strong className="font-serif text-[1.36em] font-semibold leading-relaxed" key={start}>
          {section}
        </strong>
      ) : (
        section
      );
    });
  }, [book.contents, highlights, text, targetId]);
  useLayoutEffect(() => {
    const element = container.current!;
    const go = (loc: string) => {
      if (loc.startsWith('char:')) {
        restoreTextPosition(body.current!, loc, element.getBoundingClientRect().top + 96);
        return;
      }
      if (loc && Number.isFinite(Number(loc))) {
        element.scrollTop = ((element.scrollHeight - element.clientHeight) * Number(loc)) / 100;
        return;
      }
      const n = Number(loc.replace(/^text:/, ''));
      if (Number.isInteger(n))
        element.querySelector('mark[data-start="' + n + '"]')?.scrollIntoView({ block: 'center' });
    };
    register(go);
    if (moved.current) return;
    if (target) go(target.location);
    else if (
      !restoreTextPosition(
        body.current!,
        book.progress?.currentLocation ?? '',
        element.getBoundingClientRect().top + 96,
      )
    ) {
      element.scrollTop =
        ((element.scrollHeight - element.clientHeight) * (book.progress?.percentage ?? 0)) / 100;
    }
    lastScroll.current = element.scrollTop;
    if (!book.progress) progress(element.scrollHeight <= element.clientHeight ? 100 : 0, '0');
  }, [register, book.progress, settings, progress, target]);
  useEffect(() => {
    const capture = () => {
      const sel = window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !body.current || busy) return;
      const range = sel.getRangeAt(0);
      if (!body.current.contains(range.commonAncestorContainer)) return;
      const prefix = document.createRange();
      prefix.selectNodeContents(body.current);
      prefix.setEnd(range.startContainer, range.startOffset);
      const raw = range.toString(),
        value = raw.trim();
      if (!value) return;
      const start = prefix.toString().length + raw.length - raw.trimStart().length;
      setSelection({ start, text: value });
      setSaved('');
      setError('');
    };
    document.addEventListener('selectionchange', capture);
    return () => document.removeEventListener('selectionchange', capture);
  }, [busy]);
  async function save() {
    if (!selection || busy) return;
    if (selection.text.length > 6000) {
      setError('一次最多划选 6000 字');
      return;
    }
    const overlap = highlights.some((h) => {
      const start = Number(h.location.slice(5));
      return start < selection.start + selection.text.length && start + h.text.length > selection.start;
    });
    if (overlap) {
      setError('已包含划线，请重新选择或打开原笔记。');
      return;
    }
    setBusy(true);
    try {
      const createdId = await add(selection.text, 'text:' + selection.start, 'yellow', note.trim());
      window.getSelection()?.removeAllRanges();
      setSelection(null);
      setNote('');
      setSaved(createdId || '');
    } catch {
      setError('保存失败，请重试');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      ref={container}
      data-reading-scroll=""
      className="h-full overflow-y-auto overscroll-contain px-5 sm:px-6"
      onScroll={(e) => {
        const el = e.currentTarget;
        if (el.scrollTop === lastScroll.current || document.hidden) return;
        moved.current = true;
        lastScroll.current = el.scrollTop;
        // scrollTop can have fractional pixels while the two heights are rounded.
        const distance = el.scrollHeight - el.clientHeight;
        const pct = distance - el.scrollTop <= 1 ? 100 : (100 * el.scrollTop) / distance;
        const anchor =
          pct > 0 && pct < 100 ? textPosition(body.current!, el.getBoundingClientRect().top + 96) : null;
        progress(Math.min(100, Math.max(0, pct)), anchor ?? String(pct));
      }}
    >
      <div className="mx-auto pt-24 pb-52" style={{ maxWidth: settings.pageWidth }}>
        <h1 className="text-3xl sm:text-4xl font-bold font-serif leading-snug mb-5 break-words">
          {book.title}
        </h1>
        {book.contents && (
          <div className="mb-6 leading-8">
            <p className="text-sm mb-3 opacity-75">
              {[book.author, book.metadata?.sync ? '同步文集' : '固定文集'].filter(Boolean).join(' · ')}
            </p>
            {book.description && <p className="whitespace-pre-wrap break-words">{book.description}</p>}
            {book.unavailable && (
              <p role="status" className="mt-3 text-sm">
                原稿暂不可用，正在阅读上次保存的版本。
              </p>
            )}
          </div>
        )}
        <div className="flex gap-4 text-sm mb-8 opacity-70 items-center">
          <span>选中文字即可划线</span>
          <Link
            href={'/library/notes?book=' + book.id}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex gap-1 items-center"
          >
            {highlights.length} 条笔记
            <ArrowUpRight size={15} />
          </Link>
        </div>
        <article
          ref={body}
          className="whitespace-pre-wrap break-words select-text"
          style={{
            fontSize: settings.fontSize,
            lineHeight: settings.lineHeight,
            fontFamily:
              settings.fontFamily === 'system'
                ? 'inherit'
                : settings.fontFamily === 'mono'
                  ? 'monospace'
                  : settings.fontFamily === 'serif'
                    ? 'var(--font-serif)'
                    : settings.fontFamily,
          }}
          onClick={(e) => {
            if (!window.getSelection()?.isCollapsed) e.stopPropagation();
          }}
        >
          {ranges}
        </article>
      </div>
      {(selection || saved) && (
        <div
          className="fixed z-30 bottom-14 left-1/2 -translate-x-1/2 w-[min(530px,94vw)] bg-card text-foreground rounded-2xl p-4 shadow-xl border border-card-border"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="rowBetween">
            <span className="text-sm line-clamp-1 flex-1 break-all">
              {saved ? '划线已保存' : selection?.text}
            </span>
            <button
              aria-label="关闭划线"
              className="iconButton"
              disabled={busy}
              onClick={() => {
                window.getSelection()?.removeAllRanges();
                setSaved('');
                setSelection(null);
                setNote('');
                setError('');
              }}
            >
              <X size={17} />
            </button>
          </div>
          {saved ? (
            <div className="rowActions mt-2">
              <WriteFromNote noteId={saved} />
              <Link className="lineButton" href={'/library/notes/' + saved}>
                <Check size={16} />
                查看这条笔记
              </Link>
            </div>
          ) : (
            <form
              className="flex gap-2 mt-2"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <input
                className="inkField flex-1"
                placeholder="写下想法（可选）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button className="inkButton" disabled={busy}>
                <Highlighter size={15} />
                保存划线
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="inkError">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
