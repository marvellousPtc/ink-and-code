'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Download,
  GitCompareArrows,
  History,
  PenLine,
} from 'lucide-react';
import { readings, noteText, type FirstNote, type Reading, type NoteRef } from '@/lib/first-note';
import { diffSpans } from '@/lib/reference-tracking/matching';
import { downloadMarkdown } from '@/lib/download';
import { stances, type Stance } from '@/lib/reading-replay';
import WriteFromNote from '../WriteFromNote';
import n from './first-note.module.css';

const uses = [
  { icon: History, title: '重读时，看看想法变了没', id: 'replay', tool: '观点回放' },
  { icon: PenLine, title: '写作时，带上原文和出处', id: 'features', tool: '写作草稿' },
  { icon: GitCompareArrows, title: '原文更新时，找出受影响的引用', id: 'tracking', tool: '引用追踪' },
];

export default function UseNote({
  note,
  reading,
  saved,
}: {
  note: FirstNote | null;
  reading: Reading;
  saved: NoteRef | null;
}) {
  const [index, setIndex] = useState(0);
  const [stance, setStance] = useState<Stance | null>(null);
  const [review, setReview] = useState<'old' | 'new' | null>(null);
  const book = readings[reading];
  const entry = note ?? { reading, line: 2, thought: book.example };
  const quote = book.lines[entry.line];
  const source = '《' + book.title + '》';
  const change = diffSpans(quote, book.revisions[entry.line]);
  const detail = saved ? '/library/notes/' + saved.id : '';
  useEffect(() => {
    const selectHash = () => {
      const current = uses.findIndex((item) => '#' + item.id === window.location.hash);
      if (current !== -1) setIndex(current);
    };
    queueMicrotask(selectHash);
    window.addEventListener('hashchange', selectHash);
    return () => window.removeEventListener('hashchange', selectHash);
  }, []);
  return (
    <section className={n.uses} id="use" aria-labelledby="uses-heading">
      {uses.map((item) => (
        <span className={n.anchor} key={item.id} id={item.id} />
      ))}
      <div>
        <h2 id="uses-heading">
          从阅读，
          <br />
          到写作。
        </h2>
        <div role="group" aria-label="阅读与写作" className={n.tabs}>
          {uses.map(({ icon: Icon, title, id }, i) => (
            <button type="button" key={id} aria-pressed={i === index} onClick={() => setIndex(i)}>
              <Icon size={19} />
              {title}
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </div>
      <div className={n.preview} key={index} aria-live="polite">
        <div className={n.label}>
          {uses[index].tool} · {note ? '用你的笔记预览' : '示例笔记'}
        </div>
        {index === 0 ? (
          <div>
            <blockquote>「{quote}」</blockquote>
            <h3>再读一次，你还同意吗？</h3>
            {saved ? (
              <Link className={n.link} href={'/library/notes/replay?note=' + saved.id}>
                回放这条笔记，记录新的判断
                <ArrowRight size={15} />
              </Link>
            ) : (
              <div className={n.stances}>
                {(Object.keys(stances) as Stance[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={stance === key}
                    onClick={() => setStance(key)}
                  >
                    {stance === key && <Check size={16} />}
                    {stances[key]}
                  </button>
                ))}
              </div>
            )}
            {stance && !saved && (
              <>
                <p className={n.snippet}>
                  当时的想法
                  <br />
                  <strong>{entry.thought}</strong>
                </p>
                <Link className={n.link} href={note ? '#excerpt' : '/library/notes/replay'}>
                  {note ? '保存这条笔记，留给以后重读' : '回放我的观点'}
                  <ArrowRight size={15} />
                </Link>
              </>
            )}
          </div>
        ) : index === 1 ? (
          <div>
            <h3>读{source}</h3>
            <p className={n.snippet}>{entry.thought}</p>
            <div className={n.cite}>
              <p>{quote}</p>
              {detail ? <Link href={detail}>{source} · 回看笔记 ↗</Link> : <span>——{source}</span>}
            </div>
            {saved ? (
              <WriteFromNote className={n.primary} noteId={saved.id} />
            ) : (
              <button
                className={n.primary}
                onClick={() => downloadMarkdown('读' + source, '# 读' + source + '\n\n' + noteText(entry))}
              >
                <Download size={16} />
                下载{note ? '' : '示例'}草稿
              </button>
            )}
          </div>
        ) : (
          <div>
            <h3>假如{source}出了新版</h3>
            <div className={n.comparison}>
              <p>
                <b>原文</b>
                <span>
                  {change.before.map((part, i) =>
                    part.changed ? <del key={i}>{part.text}</del> : part.text,
                  )}
                </span>
              </p>
              <p>
                <b>新版</b>
                <span>
                  {change.after.map((part, i) => (part.changed ? <ins key={i}>{part.text}</ins> : part.text))}
                </span>
              </p>
            </div>
            {!review ? (
              <div className={n.stances}>
                <button type="button" onClick={() => setReview('new')}>
                  采用新版依据
                </button>
                <button type="button" onClick={() => setReview('old')}>
                  保留原文
                </button>
              </div>
            ) : (
              <>
                <p>
                  {review === 'new'
                    ? '下次按新版核对。笔记和已有稿件会保留原样。'
                    : '继续按原文核对。笔记和已有稿件会保留原样。'}
                </p>
                <button className={n.link} onClick={() => setReview(null)}>
                  重新选择
                </button>
              </>
            )}
            <Link
              href={saved ? '/library/changes?book=' + saved.bookId : '/clips'}
              className={n.link}
            >
              {saved ? '追踪这份原文' : '试试摘录写作'}
              <ArrowUpRight size={16} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
