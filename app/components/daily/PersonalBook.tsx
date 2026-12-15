'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../ConfirmDialog';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  PenLine,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { dayKey, issue, journalText, entryLabels, validLink, type Entry } from '@/lib/journal';
import { downloadMarkdown } from '@/lib/download';
import type { Daily } from './useDaily';
import Panel from './Panel';
import s from './daily.module.css';

function Original({ item }: { item: Entry }) {
  return (
    <>
      {item.quote && <blockquote>{item.quote}</blockquote>}
      {item.source && <small>{item.source}</small>}
      {item.body && <p>{item.body}</p>}
      {item.url && validLink(item.url) && (
        <a className={s.address} href={item.url} target="_blank" rel="noreferrer">
          {item.url} ↗
        </a>
      )}
    </>
  );
}

export function PersonalBook({
  data,
  initial,
  close,
  compose,
  magazine,
  resumeLocal,
}: {
  data: Daily;
  initial: string;
  close: () => void;
  compose: () => void;
  magazine: () => void;
  resumeLocal: (id: string) => void;
}) {
  const confirm = useConfirm();
  const router = useRouter();
  const [id, setId] = useState(initial);
  const [answer, setAnswer] = useState(''),
    [search, setSearch] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const filtered = data.notes.filter((n) =>
    [n.body, n.quote, n.source, n.url, dayKey(n.date), ...data.answers(n).map((e) => e.body)]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const index = Math.max(
      0,
      filtered.findIndex((e) => e.id === id),
    ),
    entry = filtered[index];
  function reset() {
    setNotice('');
    setAnswer('');
  }
  function allow() {
    return (
      !busy &&
      (!answer.trim() ||
        confirm({
          title: '放弃这次回答？',
          description: '这段回答还没有保存。',
          confirmText: '放弃回答',
          cancelText: '继续写',
        }))
    );
  }
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice('');
    try {
      await fn();
      setAnswer('');
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(item: Entry) {
    if (
      (await allow()) &&
      (await confirm({
        title: item.kind === 'reply' ? '删除这条回答？' : '删除这页记录？',
        description:
          item.kind === 'reply' ? '删除后无法找回这条回答。' : '关联回答会一同删除，已经保存的草稿不受影响。',
        confirmText: '删除',
        variant: 'destructive',
      }))
    )
      await run(() => data.remove(item.id));
  }
  return (
    <Panel
      wide
      title="我的书"
      close={async () => {
        if (await allow()) close();
      }}
    >
      <div className={s.bookInside}>
        <aside>
          <input
            aria-label="搜索我的书"
            type="search"
            value={search}
            disabled={busy || !!answer.trim()}
            placeholder="搜索文字、书名或日期"
            onChange={(e) => {
              setId('');
              setSearch(e.target.value);
            }}
          />
          <div className={s.entryList}>
            {filtered.map((n, i) => (
              <button
                key={n.id}
                aria-pressed={i === index}
                onClick={async () => {
                  if (await allow()) {
                    reset();
                    setId(n.id);
                  }
                }}
              >
                <small>
                  {dayKey(n.date)}　{entryLabels[n.kind]}
                </small>
                <span>{n.body || n.quote}</span>
              </button>
            ))}
          </div>
        </aside>
        <div className={s.entryPage} key={entry?.id}>
          {entry ? (
            <>
              <article className={s.paper}>
                <div className={s.spread}>
                  <small>
                    {dayKey(entry.date)}　·　{entryLabels[entry.kind]}
                  </small>
                  <div className={s.row}>
                    <button
                      aria-label="上一页"
                      disabled={!index}
                      onClick={async () => {
                        if (await allow()) {
                          reset();
                          setId(filtered[index - 1].id);
                        }
                      }}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <small>
                      {index + 1} / {filtered.length}
                    </small>
                    <button
                      aria-label="下一页"
                      disabled={index + 1 === filtered.length}
                      onClick={async () => {
                        if (await allow()) {
                          reset();
                          setId(filtered[index + 1].id);
                        }
                      }}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
                <Original item={entry} />
                <div className={s.actions}>
                  {!data.userId && entry.bookId && data.books.some((b) => b.id === entry.bookId) && (
                    <button
                      onClick={async () => {
                        if (await allow()) resumeLocal(entry.bookId!);
                      }}
                    >
                      回到文章 ↗
                    </button>
                  )}
                  {entry.id.startsWith('h-') ? (
                    <Link
                      href={'/library/notes/' + entry.id.slice(2)}
                      onNavigate={async (e) => {
                        if (!busy && !answer.trim()) return;
                        e.preventDefault();
                        if (await allow()) router.push('/library/notes/' + entry.id.slice(2));
                      }}
                    >
                      查看原文与笔记 ↗
                    </Link>
                  ) : (
                    <button disabled={busy} onClick={() => remove(entry)}>
                      <Trash2 size={14} />
                      删除
                    </button>
                  )}
                  {data.userId && (
                    <button
                      disabled={busy || !!answer.trim()}
                      onClick={() => run(() => data.draft(entry.id))}
                    >
                      <PenLine size={14} />
                      打开写作草稿
                    </button>
                  )}
                </div>
                {data.answers(entry).map((a) => (
                  <div className={s.answer} key={a.id}>
                    <div className={s.spread}>
                      <small>{dayKey(a.date)}　后来</small>
                      {!a.id.startsWith('r-') && (
                        <button aria-label="删除回答" onClick={() => remove(a)}>
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    <p>{a.body}</p>
                  </div>
                ))}
              </article>
              <form
                className={s.reply}
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await data.save({ kind: 'reply', body: answer, parent: entry.id });
                    setNotice('已写在原记录下方');
                  });
                }}
              >
                <label htmlFor="reply">后来呢？</label>
                <div className={s.row}>
                  <input
                    maxLength={3000}
                    id="reply"
                    value={answer}
                    placeholder="写给那时的自己…"
                    disabled={busy}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                  <button className={s.primary} disabled={busy || !answer.trim()}>
                    保存回答
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className={s.finish}>
              <h2>{search ? '没找到这段文字' : '写下第一页'}</h2>
              <p>{search ? '换个词再试试。' : '划线、批注和随手记都会留在这里。'}</p>
            </div>
          )}
          {notice && (
            <p role="status" className={s.message}>
              {notice}
            </p>
          )}
          <div className={s.spread}>
            <button
              className={s.textButton}
              onClick={async () => {
                if (await allow()) compose();
              }}
            >
              写一条随手记 <PenLine size={14} />
            </button>
            <button
              className={s.textButton}
              onClick={async () => {
                if (await allow()) magazine();
              }}
            >
              翻阅月刊 <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export function Magazine({
  data,
  close,
  open,
  resumeLocal,
}: {
  data: Daily;
  close: () => void;
  open: (id: string) => void;
  resumeLocal: (id: string) => void;
}) {
  const monthNow = dayKey().slice(0, 7);
  const months = Array.from(new Set([monthNow, ...data.entries.map((e) => dayKey(e.date).slice(0, 7))]))
    .sort()
    .reverse();
  const [month, setMonth] = useState(months[0]),
    [index, setIndex] = useState(0),
    [excluded, setExcluded] = useState<string[]>([]);
  const rows = issue(data.entries, month);
  const selected = rows.filter((e) => !excluded.includes(e.id));
  const title = month.slice(0, 4) + ' 年 ' + Number(month.slice(5)) + ' 月 · 我的月刊';
  const lookup = new Map(data.entries.map((e) => [e.id, e]));
  const visibleIndex = Math.min(index, Math.max(0, rows.length - 1));
  const page = (e: Entry) => {
    const parent = lookup.get(e.parent || '');
    return (
      <article key={e.id} className={s.paper}>
        <small>
          {dayKey(e.date)}　·　{entryLabels[e.kind]}
        </small>
        {parent && <blockquote>回应 {dayKey(parent.date)} 的记录</blockquote>}
        <Original item={e} />
        <div className={s.actions}>
          {e.kind === 'read' && e.bookId && !data.userId && (
            <button onClick={() => resumeLocal(e.bookId!)}>
              回到文章 <ArrowUpRight size={14} />
            </button>
          )}
          {e.kind === 'read' && e.bookId && data.userId && (
            <Link href={'/library/read/' + e.bookId}>
              回到原书 <ArrowUpRight size={14} />
            </Link>
          )}
          {e.kind === 'draft' && <Link href={'/admin?draft=' + e.id.slice(2)}>打开文稿 ↗</Link>}
          {e.kind !== 'read' && e.kind !== 'draft' && (
            <button onClick={() => open(e.parent || e.id)}>
              回到我的书 <ArrowUpRight size={15} />
            </button>
          )}
          <button
            aria-pressed={!excluded.includes(e.id)}
            onClick={() =>
              setExcluded(
                excluded.includes(e.id) ? excluded.filter((id) => id !== e.id) : [...excluded, e.id],
              )
            }
          >
            {!excluded.includes(e.id) && <Check size={16} />}
            {excluded.includes(e.id) ? '加入导出' : '已选入导出'}
          </button>
        </div>
      </article>
    );
  };
  return (
    <Panel wide title="私人月刊" close={close}>
      <div className={s.issue}>
        <div className={s.issueCover}>
          <small>INK &amp; CODE　 /　{month.slice(0, 4)}</small>
          <h2>
            我的
            {
              ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][
                Number(month.slice(5))
              ]
            }
            月
          </h2>
          <p>
            {rows.length} 条记录　·　{new Set(rows.map((e) => dayKey(e.date))).size} 天
          </p>
        </div>
        <section>
          <div className={s.spread}>
            <select
              aria-label="选择月刊"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setIndex(0);
                setExcluded([]);
              }}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                  {m === monthNow ? ' · 本月' : ''}
                </option>
              ))}
            </select>
            <div className={s.row}>
              <button
                aria-label="月刊上一页"
                disabled={!visibleIndex}
                onClick={() => setIndex(visibleIndex - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <small>
                {rows.length ? visibleIndex + 1 : 0} / {rows.length}
              </small>
              <button
                aria-label="月刊下一页"
                disabled={visibleIndex + 1 >= rows.length}
                onClick={() => setIndex(visibleIndex + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
          {rows.length ? (
            page(rows[visibleIndex])
          ) : (
            <div className={s.finish}>
              <h2>留一页给今天</h2>
              <p>写一句话，或读完一页，月刊就有了第一篇。</p>
            </div>
          )}
          <small>仅本人可见 · 已选 {selected.length} 条。阅读和稿件只收录标题。</small>
          <div className={s.row}>
            <button
              className={s.primary}
              disabled={!selected.length}
              onClick={() => downloadMarkdown(title, journalText(selected, title))}
            >
              <Download size={15} />
              导出 Markdown
            </button>
            <button className={s.textButton} disabled={!selected.length} onClick={() => window.print()}>
              <Printer size={15} />
              打印 / PDF
            </button>
          </div>
        </section>
      </div>
      {createPortal(
        <div className={s.print}>
          <h1>{title}</h1>
          {selected.map((e) => (
            <article key={e.id}>
              <h3>
                {dayKey(e.date)} · {entryLabels[e.kind]}
              </h3>
              <Original item={e} />
            </article>
          ))}
        </div>,
        document.body,
      )}
    </Panel>
  );
}
