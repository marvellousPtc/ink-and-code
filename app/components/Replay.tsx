'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  History,
  Minus,
  PenLine,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  stances,
  replayDraft,
  formatJudgment,
  type ReplayCard,
  type Stance,
  type Judgment,
} from '@/lib/reading-replay';
import s from './replay.module.css';

const choices = [
  ['agree', Check],
  ['unsure', Minus],
  ['disagree', X],
] as const;

const examples: ReplayCard[] = [
  {
    id: 'write',
    quote: '只有每天都写，才能成为好作家。',
    title: '创造的节奏',
    highlighted: '半年前',
    note: '',
    history: [
      {
        id: '2',
        createdAt: '三个月前',
        stance: 'unsure',
        reason: '为了不断更，我已经三周没写自己喜欢的东西了。',
      },
      {
        id: '1',
        createdAt: '半年前',
        stance: 'agree',
        reason: '连续写了 100 天，我终于敢说自己是个写作者。',
      },
    ],
  },
  {
    id: 'focus',
    quote: '被打断的时间，一定是浪费掉的。',
    title: '注意力的边界',
    highlighted: '一年前',
    note: '',
    history: [
      {
        id: '3',
        createdAt: '一年前',
        stance: 'disagree',
        reason: '那次意外的电话，让我找到了整篇文章的开头。',
      },
    ],
  },
  {
    id: 'rest',
    quote: '休息也应该列入日程。',
    title: '留白的价值',
    highlighted: '两个月前',
    note: '',
    history: [
      { id: '4', createdAt: '两个月前', stance: 'agree', reason: '我发现，不写进日历的午休总会被会议挤掉。' },
    ],
  },
];

function label(date: string) {
  return date.includes('T')
    ? new Date(date).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })
    : date;
}

export default function Replay({ cards }: { cards?: ReplayCard[] }) {
  const sample = !cards;
  const deck = cards ?? examples;
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState<Record<string, Judgment>>({});
  const card = deck[index];
  const saved = completed[card.id];
  const [choice, setChoice] = useState<Stance | null>(null);
  const stance = saved?.stance ?? choice;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draft = drafts[card.id];
  const requestId = useRef('');
  const root = useRef<HTMLDivElement>(null);

  function next() {
    setIndex((i) => (i + 1) % deck.length);
    setChoice(null);
    setReason('');
    setError('');
    requestId.current = '';
    if (root.current && root.current.getBoundingClientRect().top < 72)
      root.current.scrollIntoView({ block: 'start' });
  }

  async function submit() {
    if (sample || busy || !stance) return;
    setBusy(true);
    setError('');
    try {
      requestId.current ||= crypto.randomUUID();
      const payload = saved
        ? { ...replayDraft(card, saved), requestId: requestId.current }
        : { highlightId: card.id, stance, reason, requestId: requestId.current };
      const response = await fetch('/api/library/' + (saved ? 'synthesis' : 'reflections'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.id) throw new Error(result.message || '未保存，请重试');
      if (saved) setDrafts((previous) => ({ ...previous, [card.id]: result.data.id }));
      else setCompleted((entries) => ({ ...entries, [card.id]: result.data }));
      requestId.current = '';
    } catch (e) {
      setError(e instanceof Error ? e.message : '网络连接失败，请重试');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.frame} ref={root} data-demo={sample}>
      <div className={s.top}>
        <span>
          <History size={18} />
          {sample ? '观点回放 · 互动示例' : '我的划线'}{' '}
        </span>
        {deck.length > 1 && (
          <button disabled={busy} onClick={next}>
            {index + 1} / {deck.length}　换一句
            <ChevronRight size={15} />
          </button>
        )}
      </div>
      <div key={card.id} className={s.paper}>
        <div className={s.date}>
          {label(card.highlighted)}
          {sample ? '的划线' : ' 划下'}
        </div>
        <blockquote>{card.quote}</blockquote>
        <h2>
          你还同意吗<span>？</span>
        </h2>
        <div className={s.choices} role="group" aria-label="现在的判断">
          {choices.map(([key, Icon]) => (
            <button
              key={key}
              onClick={() => {
                setChoice(key);
                setError('');
                requestId.current = '';
              }}
              disabled={!!saved || busy}
              aria-pressed={key === stance}
            >
              <Icon size={17} />
              {stances[key]}
            </button>
          ))}
        </div>
        {stance && (
          <div className={s.reveal}>
            <div className={s.origin} aria-live="polite">
              {sample ? (
                <span>示例书摘 ·《{card.title}》</span>
              ) : (
                <Link href={'/library/notes/' + card.id}>
                  《{card.title}》<ArrowUpRight size={15} />
                </Link>
              )}
              {card.history[0] && (
                <strong>{card.history[0].stance === stance ? '和上次一样' : '和上次不同'}</strong>
              )}
            </div>
            <div className={s.line}>
              {card.note && (
                <div>
                  <span>书中批注</span>
                  <p>{card.note}</p>
                </div>
              )}
              {card.history
                .slice()
                .reverse()
                .map((h) => (
                  <div key={h.id}>
                    <span>{label(h.createdAt)}</span>
                    <p>{formatJudgment(h)}</p>
                  </div>
                ))}
              {!card.note && !card.history.length && (
                <div>
                  <span>初读时</span>
                  <p>只留下了划线，还没有记录判断。</p>
                </div>
              )}
              <div>
                <span>这一次</span>
                <p>{saved ? formatJudgment(saved) : stances[stance]}</p>
              </div>
            </div>
            {!sample && !saved && (
              <textarea
                rows={2}
                maxLength={500}
                value={reason}
                disabled={busy}
                onChange={(e) => {
                  setReason(e.target.value);
                  requestId.current = '';
                }}
                placeholder="什么经历让你这样想？（选填）"
                aria-label="这次的想法"
                className="inkField"
              />
            )}
            <div className={s.actions}>
              {sample ? (
                <>
                  <button onClick={() => setChoice(null)}>
                    <RotateCcw size={15} />
                    重新选择
                  </button>
                  <Link href="/library/notes/replay">
                    回放我的划线
                    <ArrowRight size={16} />
                  </Link>
                </>
              ) : (
                <>
                  {saved && (
                    <span>
                      <Check size={16} />
                      判断已保存
                    </span>
                  )}
                  {draft ? (
                    <Link href={'/admin?draft=' + encodeURIComponent(draft)}>
                      打开草稿
                      <ArrowUpRight size={16} />
                    </Link>
                  ) : (
                    <button className={s.save} onClick={submit} disabled={busy}>
                      {saved ? <PenLine size={16} /> : <Check size={16} />}
                      {busy ? '保存中…' : saved ? '生成写作草稿' : '保存判断'}
                    </button>
                  )}
                </>
              )}
            </div>
            {error && (
              <p className="inkError" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
      {!sample && (
        <div className={s.bottom}>
          <span>
            {Object.keys(completed).length} / {deck.length} 已保存
          </span>
          {deck.length > 1 ? (
            <button disabled={busy} onClick={next}>
              下一句
              <ArrowRight size={16} />
            </button>
          ) : (
            <Link href="/library/notes">
              返回笔记
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
