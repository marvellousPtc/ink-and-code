'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSWRConfig } from 'swr';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  FilePenLine,
  GitCompareArrows,
  Highlighter,
  Image as ImageIcon,
  LockKeyhole,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  checkRevision,
  compactDesk,
  exportDesk,
  initialDesk,
  limits,
  makeSource,
  parseDesk,
  revisedDesk,
  usedSources,
  type Desk,
  type Source,
} from '@/lib/clippings';
import { readings } from '@/lib/first-note';
import { downloadMarkdown } from '@/lib/download';
import { diffSpans, MATCH_LABELS } from '@/lib/reference-tracking/matching';
import QuoteCard from './QuoteCard';
import s from './desk.module.css';

type Mode = 'add' | 'revision' | 'poster' | 'clear' | 'save' | 'sources';
const titles = {
  add: '加入一篇原文',
  revision: '核对新版原文',
  poster: '摘录卡片',
  clear: '新建一页',
  save: '保存到工作台',
  sources: '切换原文',
};
const cache = 'ink:clips:v1:';
const login = '/login?callbackUrl=' + encodeURIComponent('/clips?resume=clips#start');

function Modal({
  mode,
  close,
  children,
  busy,
}: {
  mode: Mode;
  close: () => void;
  children: ReactNode;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-label={titles[mode]}
    >
      <div className={s.split}>
        <h3>{titles[mode]}</h3>
        <button className={s.icon} aria-label="关闭" disabled={busy} onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function ImportText({ desk, revision, apply }: { desk: Desk; revision: boolean; apply: (d: Desk) => void }) {
  const source = desk.sources[desk.active];
  const sample = [readings.attention, readings.story].find(
    (b) => b.title === source.title && b.lines.join('\n') === source.body,
  );
  const [name, setName] = useState(revision ? source.title : '');
  const [body, setBody] = useState(revision ? (sample ? sample.revisions.join('\n') : source.body) : '');
  const [error, setError] = useState('');
  const [next, setNext] = useState<Source | null>(null);
  const matches = next ? checkRevision(desk, next) : [];
  const updated = next ? revisedDesk(desk, next) : null;
  function submit() {
    setError('');
    try {
      const incoming = makeSource(name, body);
      if (revision) {
        if (source.body === incoming.body) throw new Error('原文没有变化。修改一句或粘贴新版后重试。');
        setNext(incoming);
      } else {
        const i = desk.sources.findIndex((s) => s.title === incoming.title && s.body === incoming.body);
        if (i >= 0) {
          apply({ ...desk, active: i });
          return;
        }
        // Discard the preselected example only on the very first personal import.
        const fresh =
          desk.title === initialDesk.title &&
          desk.sources.length === 2 &&
          desk.sources[0].body === initialDesk.sources[0].body &&
          desk.clips.length === 1 &&
          desk.clips[0].source === 0 &&
          desk.clips[0].line === 2 &&
          !desk.clips[0].note;
        if (desk.sources.length >= limits.sources)
          throw new Error('最多同时打开 6 篇。请在切换原文中移除未引用的资料。');
        apply({
          ...desk,
          sources: [...desk.sources, incoming],
          active: desk.sources.length,
          clips: fresh ? [] : desk.clips,
        });
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return next ? (
    <div className={s.form}>
      <p>
        《{source.title}》 · {matches.length} 处引用，{matches.filter((m) => m.quote !== m.after).length}{' '}
        处需核对文字
      </p>
      {matches.map((m) => {
        const diff = diffSpans(m.quote, m.after ?? '', true);
        return (
          <div key={m.index} className={s.match}>
            <b>
              稿件第 {m.index + 1} 条 · {MATCH_LABELS[m.status]}
            </b>
            <p>{diff.before.map((p, i) => (p.changed ? <del key={i}>{p.text}</del> : p.text))}</p>
            {m.after && m.after !== m.quote && (
              <p>{diff.after.map((p, i) => (p.changed ? <ins key={i}>{p.text}</ins> : p.text))}</p>
            )}
          </div>
        );
      })}
      <p>
        {updated
          ? '采用后只更新本页原文和引句，保留你的想法。此前已保存的文章不会改动。'
          : '有引句无法唯一匹配，请检查新版，也可以将新版作为新资料单独摘录。'}
      </p>
      <div className={s.split}>
        <button onClick={() => setNext(null)}>返回编辑</button>
        <button className={s.primary} disabled={!updated} onClick={() => updated && apply(updated)}>
          采用新版引句
        </button>
      </div>
    </div>
  ) : (
    <form
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {revision ? (
        <p>
          《{name}》 ·{' '}
          {sample ? '已填入改写示例，可以直接比对或自行修改。' : '粘贴新版全文，对照稿件里引用的句子。'}
        </p>
      ) : (
        <label>
          出处
          <input
            value={name}
            maxLength={100}
            placeholder="书名、文章名或资料标题"
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
      )}
      <label>
        {revision ? '新版全文' : '正文'}
        <textarea
          rows={7}
          value={body}
          placeholder="粘贴一段文字，按标点自动分句。换行可另起一段。"
          onChange={(e) => setBody(e.target.value)}
          required
        />
      </label>
      <div className={s.split}>
        <small>仅暂存此标签页</small>
        <small>
          {body.length} / {limits.body}
        </small>
      </div>
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.split}>
        <Link href="/library?upload=book">导入长文或电子书 ↗</Link>
        <button className={s.primary}>
          {revision ? '对照稿件' : '开始摘句'}
          <ArrowRight size={15} />
        </button>
      </div>
    </form>
  );
}

export default function ClippingDesk({ userId, resume = false }: { userId?: string; resume?: boolean }) {
  const [desk, setDesk] = useState<Desk>(initialDesk);
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState('');
  const [ready, setReady] = useState(false);
  const [undo, setUndo] = useState<Desk | null>(null);
  const [local, setLocal] = useState(true);
  const { mutate } = useSWRConfig();
  const active = desk.sources[desk.active];
  const clips = desk.clips;
  const key = cache + (userId || 'guest');
  const draft = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const isSample =
    active.title === readings.attention.title
      ? 'attention'
      : active.title === readings.story.title
        ? 'story'
        : 'personal';
  useEffect(() => {
    try {
      const returning = resume && !!userId && sessionStorage.getItem(cache + 'handoff') === '1';
      const restored = parseDesk(
        JSON.parse(sessionStorage.getItem(returning ? cache + 'guest' : key) || 'null'),
      );
      queueMicrotask(() => {
        if (restored) setDesk(restored);
        if (returning && restored?.clips.length) {
          setMode('save');
          setPending(true);
        }
        setReady(true);
      });
    } catch {
      queueMicrotask(() => {
        setReady(true);
        setLocal(false);
      });
    }
  }, [key, resume, userId]);
  useEffect(() => {
    if (!ready || pending) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(compactDesk(desk)));
    } catch {
      queueMicrotask(() => setLocal(false));
    }
  }, [key, desk, ready, pending]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  function update(next: Desk, remember = false) {
    if (remember) setUndo(desk);
    else setUndo(null);
    setDesk(next);
    setFocus(null);
    setSaved('');
    setNotice('');
    setError('');
  }
  function open(m: Mode) {
    setError('');
    setMode(m);
  }
  function close() {
    setMode(null);
    setError('');
    if (pending) {
      setPending(false);
      try {
        sessionStorage.removeItem(cache + 'handoff');
      } catch {}
    }
  }
  function select(source: number, line?: number) {
    setDesk({ ...desk, active: source });
    setMode(null);
    setFocus(line ?? null);
    requestAnimationFrame(() => {
      const el =
        line === undefined ? paper.current : paper.current?.querySelector('[data-line="' + line + '"]');
      if (line === undefined) {
        paper.current?.scrollTo(0, 0);
      }
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  function add(line: number) {
    const i = clips.findIndex((c) => c.source === desk.active && c.line === line);
    if (i !== -1) {
      remove(i);
      return;
    }
    if (clips.length >= limits.clips) {
      setNotice('一页最多摘录 16 句。请先导出或保存。');
      return;
    }
    update({ ...desk, clips: [...clips, { source: desk.active, line, note: '' }] }, true);
    setNotice('已加入稿件 · 第 ' + (clips.length + 1) + ' 条');
    requestAnimationFrame(() => {
      const el = draft.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
  function remove(i: number) {
    update({ ...desk, clips: clips.filter((_, n) => i !== n) }, true);
    setNotice('已移除第 ' + (i + 1) + ' 条摘录');
  }
  function move(i: number, direction: number) {
    const list = clips.slice();
    list.splice(i + direction, 0, ...list.splice(i, 1));
    update({ ...desk, clips: list }, true);
    requestAnimationFrame(() => draft.current?.children[i + direction]?.scrollIntoView({ block: 'nearest' }));
  }
  async function save() {
    if (busy || !userId) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/library/clippings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(compactDesk(usedSources(desk))),
      });
      const result = await res.json();
      if (!res.ok || !result.data?.id) throw new Error(result.message || '未能保存，请重试');
      setSaved(result.data.id);
      try {
        if (pending) sessionStorage.removeItem(cache + 'guest');
      } catch {}
      close();
      void mutate((k) => {
        const url = Array.isArray(k) ? k[0] : k;
        return typeof url === 'string' && /^\/api\/(article|library)\//.test(url);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接中断，请重试。');
    } finally {
      setBusy(false);
    }
  }
  function signIn() {
    try {
      sessionStorage.setItem(cache + 'guest', JSON.stringify(compactDesk(desk)));
      sessionStorage.setItem(cache + 'handoff', '1');
      window.location.assign(login);
    } catch {
      setLocal(false);
      setNotice('浏览器无法暂存，请先下载稿件。');
    }
  }
  const any = !!clips.length;
  const count = new Set(clips.map((c) => c.source)).size;
  return (
    <section id="start" className={s.desk} aria-labelledby="home-title">
      <div className={s.head}>
        <h1 id="home-title">
          摘一句，<em>写成一页。</em>
        </h1>
        <p>点选原文，写下想法。换一篇继续摘，出处跟着走。</p>
      </div>
      <div className={s.workspace}>
        <section className={s.reader} aria-label="可摘录的原文">
          <div className={s.tools}>
            <button className={s.source} onClick={() => open('sources')} aria-label="切换原文">
              <BookOpen size={17} />
              换一篇
              <ChevronDown size={14} />
            </button>
            <button className={s.light} onClick={() => open('add')}>
              <ClipboardPaste size={16} />
              粘贴自己的文字
            </button>
          </div>
          <div className={s.banner} data-art={isSample}>
            <span>{isSample === 'personal' ? '个人资料' : '试读节选'}</span>
            <h2>{active.title}</h2>
          </div>
          <div className={s.passages} ref={paper}>
            {active.lines.map(({ text }, line) => {
              const idx = clips.findIndex((c) => c.source === desk.active && c.line === line);
              return (
                <button
                  key={line}
                  data-line={line}
                  data-focus={focus === line}
                  aria-pressed={idx >= 0}
                  aria-label={(idx >= 0 ? '移除摘录' : '摘录') + '「' + text + '」'}
                  onClick={() => add(line)}
                >
                  <span>
                    <mark>{text}</mark>
                  </span>
                  {idx >= 0 ? <b>{idx + 1}</b> : <Plus size={16} />}
                </button>
              );
            })}
          </div>
          <div className={s.lower}>
            <span>
              <Highlighter size={15} />
              点句子即可摘录
            </span>
            <button onClick={() => open('revision')} disabled={!clips.some((c) => c.source === desk.active)}>
              <GitCompareArrows size={15} />
              核对新版
            </button>
          </div>
        </section>
        <button
          type="button"
          className={s.bridge}
          aria-label="写下第一条想法"
          title="写下第一条想法"
          onClick={() => {
            if (!clips.length) add(0);
            requestAnimationFrame(() => draft.current?.querySelector('textarea')?.focus());
          }}
        >
          <ArrowRight size={19} />
        </button>
        <section className={s.manuscript} aria-label="我的稿件">
          <div className={s.tools}>
            <div className={s.source}>
              <FilePenLine size={17} />
              我的稿件{' '}
              <small>
                {count} 篇来源 · {clips.length} 句
              </small>
            </div>
            <div className={s.inline}>
              {undo && (
                <button
                  className={s.icon}
                  onClick={() => {
                    update(undo);
                    setNotice('已撤销');
                  }}
                  aria-label="撤销上一步"
                  title="撤销上一步"
                >
                  <RotateCcw size={16} />
                </button>
              )}
              <button
                className={s.icon}
                onClick={() => open('clear')}
                aria-label="清空并新建"
                title="清空并新建"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
          <input
            className={s.title}
            aria-label="稿件标题"
            maxLength={100}
            value={desk.title}
            placeholder="给这页起个名字"
            onChange={(e) => update({ ...desk, title: e.target.value })}
          />
          <div className={s.clips} ref={draft}>
            {!any && (
              <div className={s.blank}>
                <Highlighter size={26} />
                <p>点一句喜欢的原文</p>
                <small>它会连同出处一起出现在这里。</small>
              </div>
            )}
            {clips.map((c, i) => {
              const src = desk.sources[c.source],
                line = src.lines[c.line];
              return (
                <article key={c.source + '-' + c.line}>
                  <div className={s.quote}>
                    <b>{i + 1}</b>
                    <blockquote>{line.text}</blockquote>
                  </div>
                  <div className={s.origin}>
                    <button onClick={() => select(c.source, c.line)} title="定位原文">
                      <span>
                        《{src.title}》 · 第 {line.paragraph} 段
                      </span>
                      <ArrowUpRight size={13} />
                    </button>
                    <div className={s.inline}>
                      {i > 0 && (
                        <button aria-label={'上移第 ' + (i + 1) + ' 条'} onClick={() => move(i, -1)}>
                          <ArrowUp size={15} />
                        </button>
                      )}
                      {i < clips.length - 1 && (
                        <button aria-label={'下移第 ' + (i + 1) + ' 条'} onClick={() => move(i, 1)}>
                          <ArrowDown size={15} />
                        </button>
                      )}
                      <button aria-label={'移除第 ' + (i + 1) + ' 条'} onClick={() => remove(i)}>
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                  <textarea
                    aria-label={'第 ' + (i + 1) + ' 条想法'}
                    maxLength={limits.note}
                    rows={2}
                    placeholder={
                      src.title === readings.attention.title && c.line === 2
                        ? '写下你的想法，比如「明天早起，先写一页再看消息。」'
                        : '这句话让你想到了什么？'
                    }
                    value={c.note}
                    onChange={(e) =>
                      update({
                        ...desk,
                        clips: clips.map((item, j) => (i === j ? { ...c, note: e.target.value } : item)),
                      })
                    }
                  />
                </article>
              );
            })}
          </div>
          <div className={s.actions}>
            <div className={s.inline}>
              <button disabled={!any} onClick={() => open('poster')}>
                <ImageIcon size={16} />
                做卡片
              </button>
              <button
                disabled={!any}
                aria-label="复制全文"
                title="复制全文"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(exportDesk(desk));
                    setNotice('已复制全文和出处');
                  } catch {
                    setNotice('无法访问剪贴板，请下载稿件');
                  }
                }}
              >
                <Copy size={16} />
              </button>
              <button
                disabled={!any}
                aria-label="下载 Markdown"
                title="下载 Markdown"
                onClick={() => downloadMarkdown(desk.title, exportDesk(desk, true))}
              >
                <Download size={16} />
              </button>
            </div>
            {saved ? (
              <Link className={s.primary} href={'/admin?draft=' + saved}>
                继续写作 <ArrowUpRight size={16} />
              </Link>
            ) : (
              <button
                className={s.primary}
                disabled={!any}
                onClick={() => (userId ? open('save') : signIn())}
              >
                {userId ? '保存到工作台' : '登录保存'}
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </section>
        <div className={s.status} role="status">
          {notice ||
            (saved ? (
              <>
                <Check size={15} />
                已保存 <Link href="/library/notes">查看笔记</Link>
                <Link href="/library/changes">追踪引用</Link>
              </>
            ) : (
              <>
                <LockKeyhole size={13} />
                {local ? '暂存于当前标签页，登录确认后才会上传。' : '暂存不可用，请及时下载。'}
              </>
            ))}
        </div>
      </div>
      {mode && (
        <Modal mode={mode} close={close} busy={busy}>
          {(mode === 'add' || mode === 'revision') && (
            <ImportText
              desk={desk}
              revision={mode === 'revision'}
              apply={(next) => {
                update(next, true);
                close();
                setNotice(mode === 'add' ? '已加入原文，点一句开始摘录' : '已更新本页引句');
                requestAnimationFrame(() => paper.current?.scrollTo(0, 0));
              }}
            />
          )}
          {mode === 'poster' && <QuoteCard desk={desk} />}
          {mode === 'sources' && (
            <div className={s.form}>
              <p>切换原文后，已经摘录的内容会留在同一份稿件。</p>
              {desk.sources.map((src, i) => (
                <div className={s.choice} key={i}>
                  <button onClick={() => select(i)}>
                    <BookOpen size={17} />
                    <span>{src.title}</span>
                    {i === desk.active && <Check size={16} />}
                  </button>
                  {!clips.some((c) => c.source === i) && i !== desk.active && (
                    <button
                      className={s.icon}
                      aria-label={'移除资料' + src.title}
                      onClick={() =>
                        update(
                          {
                            ...desk,
                            active: desk.active > i ? desk.active - 1 : desk.active,
                            sources: desk.sources.filter((_, n) => n !== i),
                            clips: clips.map((c) => ({
                              ...c,
                              source: c.source > i ? c.source - 1 : c.source,
                            })),
                          },
                          true,
                        )
                      }
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button className={s.light} onClick={() => open('add')}>
                <Plus size={16} />
                粘贴新原文
              </button>
            </div>
          )}
          {mode === 'clear' && (
            <div className={s.form}>
              <p>清空本页摘录、想法和粘贴的资料。已保存到账号的内容不受影响。</p>
              <button
                className={s.primary}
                onClick={() => {
                  update({ ...initialDesk, clips: [] });
                  close();
                  paper.current?.scrollTo(0, 0);
                }}
              >
                清空并新建
              </button>
            </div>
          )}
          {mode === 'save' && (
            <div className={s.form}>
              <p>
                将引用的 {count} 篇完整原文存入个人阅读空间，{clips.length}{' '}
                条摘录和想法存入我的笔记，并生成一份带出处的私密草稿。相同内容会打开原来的草稿。
              </p>
              {usedSources(desk).sources.map((src, i) => (
                <small key={i}>
                  《{src.title}》 · {src.body.length} 字
                </small>
              ))}
              <p>请确认你有权使用这些内容。修改后再次保存会生成新稿。</p>
              {error && (
                <p role="alert" className={s.error}>
                  {error}
                </p>
              )}
              <button className={s.primary} onClick={save} disabled={busy}>
                {busy ? '正在保存…' : '确认保存'}
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}
