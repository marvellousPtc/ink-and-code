'use client';
import { useState } from 'react';
import Link from 'next/link';
import useSWR, { useSWRConfig } from 'swr';
import {
  ArrowUpRight,
  Check,
  Download,
  GitCompareArrows,
  History,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useConfirm } from '@/app/components/ConfirmDialog';
import { fetcher, post } from '@/lib/fetcher';
import { diffSpans, MATCH_LABELS } from '@/lib/reference-tracking/matching';
import type { getTrackingSources, getTrackDetail, ReviewDecision } from '@/lib/reference-tracking/store';
import { downloadMarkdown } from '@/lib/download';
import DocumentDialog from '../DocumentDialog';
import s from './changes.module.css';

type Sources = Awaited<ReturnType<typeof getTrackingSources>>;
type Detail = Awaited<ReturnType<typeof getTrackDetail>>;
type Impact = Detail['impacts'][number];
const decisions: Record<string, string> = {
  adopt: '采用新版依据',
  keep: '保留旧版',
  later: '稍后复核',
  pending: '待复核',
};
const pending = (item: Impact) =>
  item.decision === 'later' ||
  (item.decision === 'pending' && !['unchanged', 'moved'].includes(item.analysis.status));
const status = (item: Impact) =>
  item.decision === 'pending' && !pending(item) ? '无需复核' : decisions[item.decision];
function report(detail: Detail) {
  const title = detail.track.title + ' · V' + detail.revision.number + ' 引用复核';
  const lines = detail.impacts.map((i) =>
    [
      '## ' + MATCH_LABELS[i.analysis.status] + ' · ' + status(i),
      '原依据 V' + i.fromNumber + '\n\n> ' + i.analysis.quote.replaceAll('\n', '\n> '),
      '新版段落\n\n> ' + (i.analysis.after || '无法唯一定位').replaceAll('\n', '\n> '),
      i.noteSnapshot ? '笔记 · ' + i.noteSnapshot : '',
      ...i.posts.map((p) => '关联稿件 · ' + p.title + (p.linked ? '' : '（历史关联）')),
      ...i.reviews.map(
        (r) =>
          new Date(r.createdAt).toLocaleString('zh-CN') + ' · ' + decisions[r.decision] + ' ' + r.comment,
      ),
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  downloadMarkdown(title, ['# ' + title, ...lines].join('\n\n'));
}

export default function Changes({ initial }: { initial: string }) {
  const { data, error, mutate } = useSWR<Sources>('/api/library/changes', fetcher);
  const [choice, choose] = useState(initial);
  const [baseline, setBaseline] = useState(false);
  if (error)
    return (
      <div className="desk inkEmpty" role="alert">
        暂时无法加载引用追踪
        <button className="lineButton" onClick={() => mutate()}>
          重试
        </button>
      </div>
    );
  if (!data)
    return (
      <div className="desk inkEmpty">
        <Loader2 className="animate-spin" />
      </div>
    );
  const { books, tracks } = data;
  const available = books.filter((b) => !tracks.some((t) => t.bookId === b.id));
  const options = [...tracks, ...available.map((b) => ({ ...b, bookId: b.id }))];
  const bookId = options.find((o) => o.bookId === choice)?.bookId || options[0]?.bookId;
  const track = tracks.find((t) => t.bookId === bookId);
  const book = available.find((b) => b.id === bookId);
  return (
    <div className="desk">
      <div className="pageHead">
        <h1>引用追踪</h1>
        <Link href="/library/notes" className="lineButton">
          我的笔记 <ArrowUpRight size={16} />
        </Link>
      </div>
      {!options.length ? (
        <section className={s.intro}>
          <GitCompareArrows size={37} />
          <h2>先留下第一条划线</h2>
          <p>导入新版后，在这里对照原文和关联稿件。</p>
          <div className="rowActions justify-center mt-5">
            <Link href="/library?upload=book" className="inkButton">导入原文<ArrowUpRight size={16}/></Link>
            <Link href="/clips" className="lineButton">先试试摘录写作</Link>
          </div>
        </section>
      ) : (
        <>
          <div className={s.sources}>
            <select
              className="inkField"
              aria-label="切换追踪资料"
              value={bookId}
              onChange={(e) => choose(e.target.value)}
            >
              {tracks.length > 0 && (
                <optgroup label="追踪中">
                  {tracks.map((t) => (
                    <option value={t.bookId} key={t.id}>
                      {t.title} · V{t.version}
                      {t.pending ? ' · ' + t.pending + ' 待复核' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              {available.length > 0 && (
                <optgroup label="可建立追踪">
                  {available.map((b) => (
                    <option value={b.id} key={b.id}>
                      {b.title} · {b.notes} 条划线
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <button className="iconButton" aria-label="刷新资料" onClick={() => mutate()}>
              <RotateCw size={16} />
            </button>
          </div>
          {track ? (
            <ReviewBoard
              key={track.id}
              track={track}
              refresh={async () => {
                choose(track.bookId);
                await mutate();
              }}
            />
          ) : (
            book && (
              <section className={s.intro}>
                <GitCompareArrows size={38} />
                <h2>{book.title}</h2>
                <p>
                  {book.notes} 条划线 · {book.canUseStored ? '可使用阅读器正文' : '需导入原版正文'}
                </p>
                <button className="inkButton" onClick={() => setBaseline(true)}>
                  <Plus size={17} />
                  建立追踪
                </button>
                {baseline && (
                  <DocumentDialog
                    mode="baseline"
                    bookId={book.id}
                    stored={book.canUseStored}
                    onClose={() => setBaseline(false)}
                    onSuccess={() => {
                      setBaseline(false);
                      choose(book.id);
                      mutate();
                    }}
                  />
                )}
              </section>
            )
          )}
        </>
      )}
    </div>
  );
}
function ReviewBoard({ track, refresh }: { track: Sources['tracks'][number]; refresh: () => Promise<void> }) {
  const [version, setVersion] = useState<number | null>(null),
    [upload, setUpload] = useState(false),
    [filter, setFilter] = useState('all');
  const [failure, setFailure] = useState(''),
    [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const path = '/api/library/changes/' + track.id;
  const {
    data: detail,
    error,
    mutate,
  } = useSWR<Detail>(path + '?version=' + (version ?? track.version), fetcher);
  async function remove() {
    if (
      !(await confirm({
        title: '删除这份追踪？',
        description: '将删除这份资料的所有追踪版本、快照与复核记录，原书、笔记和稿件保留。此操作不可撤销。',
        variant: 'destructive',
        confirmText: '删除追踪',
      }))
    )
      return;
    setBusy(true);
    setFailure('');
    try {
      const res = await fetch(path + '?version=' + track.version, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).message);
      await refresh();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : '删除失败，请重试');
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <div className="inkEmpty" role="alert">
        复核记录加载失败
        <button
          className="lineButton"
          onClick={() => {
            refresh();
            mutate();
          }}
        >
          重试
        </button>
      </div>
    );
  if (!detail)
    return (
      <div className="inkEmpty">
        <Loader2 className="animate-spin" />
      </div>
    );
  const { revision, versions, impacts } = detail;
  const current = detail.track.version === revision.number;
  const todo = impacts.filter(pending);
  const linked = new Set(impacts.flatMap((i) => i.posts.filter((p) => p.linked).map((p) => p.id)));
  const visible = (
    filter === 'pending'
      ? todo
      : filter === 'done'
        ? impacts.filter((i) => ['adopt', 'keep'].includes(i.decision))
        : impacts
  )
    .slice()
    .sort((a, b) => Number(pending(b)) - Number(pending(a)));
  return (
    <>
      <section className={s.summary}>
        <div>
          <h2>{track.title}</h2>
          <div className={s.stats}>
            <span>
              <strong>{todo.length}</strong>待复核
            </span>
            <span>
              <strong>{impacts.length}</strong>已比对
            </span>
            <span>
              <strong>{linked.size}</strong>关联稿件
            </span>
          </div>
        </div>
        <button className="inkButton" onClick={() => setUpload(true)} disabled={busy || !current}>
          <Plus size={16} />
          导入新版
        </button>
      </section>
      {upload && (
        <DocumentDialog
          mode="revision"
          trackId={track.id}
          version={revision.number}
          onClose={() => setUpload(false)}
          onSuccess={() => {
            setUpload(false);
            setVersion(null);
            setFilter('all');
            refresh();
          }}
        />
      )}
      <div className="rowBetween mb-5">
        <select
          className="inkField max-w-full"
          aria-label="版本历史"
          value={revision.number}
          onChange={(e) => {
            setVersion(Number(e.target.value) === track.version ? null : Number(e.target.value));
            setFilter('all');
          }}
        >
          {versions.map((v) => (
            <option key={v.number} value={v.number}>
              V{v.number} · {v.label} {v.number === detail.track.version ? '（当前）' : '（只读）'}
            </option>
          ))}
        </select>
        <div className="rowActions">
          {!!impacts.length && (
            <button className="lineButton" onClick={() => report(detail)}>
              <Download size={15} />
              导出报告
            </button>
          )}
          <button
            className="iconButton"
            aria-label="刷新复核"
            onClick={() => {
              mutate();
              refresh();
            }}
          >
            <RotateCw size={16} />
          </button>
          <button className="iconButton" disabled={busy} aria-label="删除追踪" onClick={remove}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      {failure && (
        <p className="inkError" role="alert">
          {failure}
        </p>
      )}
      {!current && (
        <button
          className="lineButton mb-4"
          onClick={() => {
            setVersion(null);
            refresh();
          }}
        >
          历史只读 · 返回最新版
        </button>
      )}
      {revision.number === 1 ? (
        <div className="inkEmpty inkPanel">
          <Check size={28} />
          <h2>已建立原版</h2>导入新版后，将逐条比对划线，列出带笔记链接的稿件。
        </div>
      ) : (
        <>
          <div className="pillTabs mb-5">
            {[
              ['all', '全部'],
              ['pending', '待复核'],
              ['done', '已复核'],
            ].map(([key, label]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>
          {visible.map((i) => (
            <Compare
              key={i.id}
              item={i}
              version={revision.number}
              current={current}
              reload={async () => {
                await mutate();
              }}
            />
          ))}
          {!visible.length && (
            <div className="inkEmpty inkPanel">{filter === 'pending' ? '已完成本版复核' : '暂无记录'}</div>
          )}
        </>
      )}
    </>
  );
}
function Compare({
  item,
  version,
  current,
  reload,
}: {
  item: Impact;
  version: number;
  current: boolean;
  reload: () => Promise<void>;
}) {
  const [comment, setComment] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const { mutate } = useSWRConfig();
  const a = item.analysis;
  const spans = diffSpans(a.before, a.after ?? a.before, true);
  async function review(decision: ReviewDecision) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await post('/api/library/changes/review', {
        impactId: item.id,
        expectedVersion: version,
        expectedReviewVersion: item.reviewVersion,
        comment,
        decision,
      });
      setComment('');
      await reload();
      void mutate('/api/library/changes');
      void mutate((k) => Array.isArray(k) && k[0] === '/api/library/highlights?all=1');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '复核失败，请重试');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className={'inkPanel ' + s.item}>
      <div className="rowBetween">
        <h3>{MATCH_LABELS[a.status]}</h3>
        <span className={s.badge} data-pending={pending(item)} role="status">
          {status(item)}
        </span>
      </div>
      <div className={s.compare}>
        {(['before', 'after'] as const).map((side) => (
          <section key={side}>
            <span>
              V{side === 'before' ? item.fromNumber : version}{' '}
              {(side === 'before' ? a.fromParagraph : a.toParagraph)
                ? ' · 第 ' + (side === 'before' ? a.fromParagraph : a.toParagraph) + ' 段'
                : ''}
            </span>
            <p>
              {side === 'after' && a.after === null
                ? '未能唯一定位，请人工核对。'
                : spans[side].map((t, n) => (t.changed ? <mark key={n}>{t.text}</mark> : t.text))}
            </p>
          </section>
        ))}
      </div>
      {a.beforeContext && (
        <details open={a.status === 'context_changed'}>
          <summary>查看上下文</summary>
          <div className={s.compare}>
            <p>{a.beforeContext}</p>
            <p>{a.afterContext || '未定位'}</p>
          </div>
        </details>
      )}
      {item.noteSnapshot && <p className={s.note}>{item.noteSnapshot}</p>}
      <div className={s.links}>
        {item.noteAvailable ? (
          <Link href={'/library/notes/' + item.highlightId}>
            原始笔记 <ArrowUpRight size={14} />
          </Link>
        ) : (
          <span>原始笔记已删除</span>
        )}
        {item.posts.map((p) =>
          p.available ? (
            <Link href={'/admin?draft=' + p.id} key={p.id}>
              {p.linked ? '稿件' : '历史关联'} · {p.title}
              <ArrowUpRight size={14} />
            </Link>
          ) : (
            <span key={p.id}>{p.title}（已删除）</span>
          ),
        )}
      </div>
      {!!item.reviews.length && (
        <details>
          <summary>
            <History size={15} className="inline" /> 复核记录 · {item.reviews.length}
          </summary>
          {item.reviews.map((r) => (
            <p key={r.id}>
              {new Date(r.createdAt).toLocaleString('zh-CN')} · {decisions[r.decision]} {r.comment}
            </p>
          ))}
        </details>
      )}
      {current && (
        <>
          <div className={s.actions}>
            <input
              className="inkField"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={3000}
              aria-label="复核备注"
              placeholder="复核备注（可选）"
            />
            <div className="rowActions">
              {(['adopt', 'keep', 'later'] as const).map((d) => (
                <button
                  key={d}
                  className={d === 'adopt' ? 'inkButton' : 'lineButton'}
                  disabled={busy || (d === 'adopt' && !a.candidateQuote)}
                  onClick={() => review(d)}
                >
                  {decisions[d]}
                </button>
              ))}
            </div>
          </div>
          <p className="inkHint mt-3">
            {a.candidateQuote
              ? '选择只影响下次比对依据，笔记和稿件需自行修订。'
              : '匹配不确定，暂不可采用新版。'}
          </p>
        </>
      )}
      {message && (
        <p className="inkError" role="alert">
          {message}
        </p>
      )}
    </article>
  );
}
