'use client';
import { useEffect, useState, useRef } from 'react';
import { useConfirm } from '../ConfirmDialog';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BookShowcase from '../collection/BookShowcase';
import { PrivacyStrip } from './PrivacyStrip';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Feather,
  LibraryBig,
  Link2,
  LockKeyhole,
  PenLine,
  Plus,
  Sun,
  Bookmark,
  Clock3,
} from 'lucide-react';
import { dayKey, planDay, type Volume } from '@/lib/journal';
import { empty, useJournalDrafts, type Mode } from './useJournalDrafts';
import { linkEntry, LinkFields } from './LinkFields';
import JournalSection from './JournalSection';
import j from './journal.module.css';
import { samples } from '@/lib/journal-samples';
import { useDaily } from './useDaily';
import Cover, { Horizon } from './Cover';
import Panel from './Panel';
import Session from './Session';
import { PersonalBook, Magazine } from './PersonalBook';
import s from './daily.module.css';

type Part = { volume: Volume; limit: number; minutes: number };
export default function DailyHome({ userId, date }: { userId?: string; date: string }) {
  const confirm = useConfirm();
  const router = useRouter();
  const data = useDaily(userId);
  const [now, setNow] = useState(date);
  const [turns, setTurns] = useState(0),
    [minutes, setMinutes] = useState(10);
  const back = turns % 2 !== 0;
  function setBack(face: boolean) {
    setTurns((n) => ((n % 2 !== 0) === face ? n : n + 1));
  }
  const [modal, setModal] = useState<'book' | 'issue' | 'inbox' | 'reader' | ''>('');
  const [queue, setQueue] = useState<Part[]>([]),
    [page, setPage] = useState('');
  const [mode, setMode] = useState<Mode>('note');
  const { drafts, store, restored, failed, hasDraft, discardAll } = useJournalDrafts(userId);
  const { body, title, url } = drafts[mode];
  const draftForm = useRef<HTMLFormElement>(null);
  const lastField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [pending, setPending] = useState(false),
    [failure, setFailure] = useState('');
  function edit(fields: Partial<typeof empty>) {
    setFailure('');
    store(mode, { ...drafts[mode], ...fields });
  }
  function focusEditor() {
    draftForm.current?.querySelector<HTMLElement>('input,textarea')?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (modal !== 'inbox') return;
    const frame = requestAnimationFrame(focusEditor);
    return () => cancelAnimationFrame(frame);
  }, [modal]);
  useEffect(() => {
    if (!hasDraft) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    // Same-tab client navigation doesn't fire beforeunload.
    const protect = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (
        !link ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        link.origin !== location.origin ||
        link.pathname === '/'
      )
        return;
      event.preventDefault();
      const destination = link.pathname + link.search + link.hash;
      void confirm({
        title: '放弃未保存的内容？',
        description: '随手记、链接或长文里还有未保存的内容。离开后，这些内容会丢失。',
        cancelText: '继续编辑',
        confirmText: '放弃并离开',
        variant: 'destructive',
      }).then((leave) => {
        if (leave) {
          discardAll();
          router.push(destination);
        } else
          requestAnimationFrame(() => {
            if (lastField.current?.isConnected) lastField.current.focus();
            else draftForm.current?.querySelector<HTMLElement>('textarea,input')?.focus();
          });
      });
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', protect, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', protect, true);
    };
  }, [hasDraft, confirm, router, discardAll]);

  const resumed = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const working = data.ready && !pending;
  const canSave =
    working && !!(mode === 'link' ? url.trim() : body.trim() && (mode === 'note' || title.trim()));
  const then = data.notes.filter((n) => dayKey(n.date) < now);
  const review = then.length ? then[Math.floor(+new Date(now) / 86400000) % then.length] : null;
  const schedule = planDay(data.queue, minutes, data.speed, !!review);
  const first = schedule[0];
  const day = new Date(now + 'T00:00:00Z');
  const today =
    day.getUTCMonth() + 1 + ' 月 ' + day.getUTCDate() + ' 日　星期' + '日一二三四五六'[day.getUTCDay()];
  function close() {
    setModal('');
  }
  function book(id = '') {
    setBack(true);
    setPage(id);
    setModal('book');
  }
  function magazine() {
    setModal('issue');
  }
  function write() {
    choose('note');
    close();
    setBack(true);
    requestAnimationFrame(() => {
      document.getElementById('write')?.scrollIntoView({ block: 'center' });
      input.current?.focus({ preventScroll: true });
    });
  }
  function read(items: Part[] = schedule) {
    if (!items.length) {
      inbox('article');
      return;
    }
    if (items[0].volume.native) {
      window.location.assign('/library/read/' + items[0].volume.id);
      return;
    }
    setBack(false);
    setQueue(items);
    setModal('reader');
  }
  function resumeLocal(id: string) {
    const volume = data.books.find((b) => b.id === id);
    if (!volume || userId) return;
    read([
      {
        volume: volume.at >= volume.size ? { ...volume, at: 0 } : volume,
        limit: minutes * data.speed,
        minutes,
      },
    ]);
  }
  function clear() {
    edit(empty);
  }
  function choose(value: Mode) {
    setFailure('');
    setMode(value);
  }
  async function save() {
    if (!canSave) return;
    setFailure('');
    setPending(true);
    try {
      if (mode === 'article') {
        const volume = await data.addText(title, body);
        clear();
        read([{ volume, limit: minutes * data.speed, minutes }]);
      } else {
        const id = await data.save(mode === 'note' ? { kind: 'note', body } : linkEntry(url, title));
        clear();
        book(id);
      }
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(dayKey()), 60000);
    const show = (hash: string) => {
      if (hash === '#write') {
        setBack(true);
        setMode('note');
        setFailure('');
        requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
      }
      if (hash === '#mine') setBack(true);
      if (hash === '#magazine') {
        setBack(true);
        setModal('issue');
        window.history.replaceState(null, '', '/#mine');
        document.getElementById('mine')?.scrollIntoView({ behavior: 'instant' });
      }
      if (hash === '#today') setBack(false);
    };
    const route = () => show(location.hash);
    const click = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest('a');
      if (
        !link ||
        link.origin !== location.origin ||
        link.pathname !== '/' ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      if (link.hash === '#magazine') event.preventDefault();
      show(link.hash);
    };
    route();
    window.addEventListener('hashchange', route);
    document.addEventListener('click', click);
    return () => {
      document.removeEventListener('click', click);
      clearInterval(timer);
      window.removeEventListener('hashchange', route);
    };
  }, []);
  useEffect(() => {
    if (!data.ready || resumed.current) return;
    resumed.current = true;
    const params = new URLSearchParams(location.search);
    const article = data.books.find((v) => v.id === params.get('local'));
    const target = params.get('entry');
    if (article && !userId) {
      setQueue([
        {
          volume: article.at >= article.size ? { ...article, at: 0 } : article,
          limit: 10 * data.speed,
          minutes: 10,
        },
      ]);
      setModal('reader');
    } else if (target && data.notes.some((e) => e.id === target)) {
      setPage(target);
      setModal('book');
      setBack(true);
    } else if (params.get('collect') === 'link' || params.get('collect') === 'article') {
      setMode(params.get('collect') === 'article' ? 'article' : 'link');
      setModal('inbox');
    } else if (location.hash === '#mine' || location.hash === '#write') {
      // The reading plan above the journal changes height when personal data arrives.
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }
    if (target || params.has('local') || params.has('collect')) window.history.replaceState(null, '', '/');
  }, [data.ready, data.books, data.notes, data.speed, userId]);
  function inbox(value: Mode) {
    choose(value);
    setModal('inbox');
  }
  if (data.locked)
    return (
      <div className={s.home}>
        <section className={s.finish} role="alert">
          <h2>登录状态已改变</h2>
          <p>私人内容已隐藏。请刷新页面，确认当前账号。</p>
          <button className={s.primary} onClick={() => location.reload()}>
            刷新页面
          </button>
        </section>
      </div>
    );
  const storage = userId ? '仅自己可见 · 随账号同步' : '访客记录仅保存在此浏览器';
  const maxLength = mode === 'article' ? 500000 : mode === 'link' ? 2048 : 6000;
  const form = (
    <form
      ref={draftForm}
      onFocus={(event) => {
        if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) {
          lastField.current = event.target;
        }
      }}
      className={j.form}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        if (canSave && !e.repeat) e.currentTarget.requestSubmit();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className={j.tabs} role="group" aria-label="记录方式">
        {(
          [
            ['note', '随手记', PenLine],
            ['link', '收藏链接', Link2],
            ['article', '粘贴长文', BookOpen],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            disabled={pending}
            aria-pressed={mode === value}
            onClick={() => {
              choose(value);
              requestAnimationFrame(focusEditor);
            }}
          >
            <Icon size={16} />
            {label}
            {value !== mode && (drafts[value].body || drafts[value].url || drafts[value].title) && (
              <span className={j.dot} title="有未保存的内容">
                <span className="sr-only">有未保存的内容</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div className={j.editor} data-mode={mode} key={mode}>
        {mode === 'link' && <LinkFields title={title} url={url} pending={pending} edit={edit} />}
        {mode === 'article' && (
          <input
            required
            value={title}
            maxLength={120}
            disabled={pending}
            onChange={(e) => edit({ title: e.target.value })}
            placeholder="文章标题"
            aria-label="标题"
          />
        )}
        {mode !== 'link' && (
          <textarea
            ref={input}
            value={body}
            required
            maxLength={maxLength}
            disabled={pending}
            onChange={(e) => edit({ body: e.target.value })}
            placeholder={mode === 'note' ? '这一刻，想记下什么？' : '粘贴有权保存的正文，加入今日阅读…'}
            aria-label={mode === 'note' ? '随手记' : '文章正文'}
          />
        )}
      </div>
      {failed.length > 0 && (
        <p className={s.alert} role="alert">
          浏览器无法暂存草稿，请在离开前保存或复制内容。
        </p>
      )}
      {restored.includes(mode) && (
        <div className={j.recovered} role="status">
          已恢复上次未保存的内容
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (
                await confirm({
                  title: '丢弃当前草稿？',
                  description: '只清除当前输入方式下的草稿，其他草稿会保留。',
                  confirmText: '丢弃',
                  variant: 'destructive',
                })
              ) {
                clear();
                focusEditor();
              }
            }}
          >
            丢弃草稿
          </button>
        </div>
      )}
      {failure && (
        <p className={s.alert} role="alert">
          {failure}
        </p>
      )}
      <div className={j.footer}>
        <span>
          {mode === 'link' ? url.length : body.length} / {maxLength.toLocaleString('zh-CN')}
        </span>
        <span className={j.shortcut}>⌘ / Ctrl + Enter</span>
        <button
          className={j.save}
          disabled={!canSave}
          title="⌘ Enter 或 Ctrl Enter 保存"
          aria-keyshortcuts="Meta+Enter Control+Enter"
        >
          {pending
            ? '保存中…'
            : mode === 'article'
              ? '保存并阅读'
              : mode === 'link'
                ? '收藏链接'
                : '写进我的书'}
          <ArrowRight size={15} />
        </button>
      </div>
    </form>
  );
  return (
    <div className={s.home}>
      <section className={s.hero} data-back={back} aria-label="双面书">
        <Horizon />
        <div className={s.heroInside}>
          <div className={s.intro}>
            <h1>
              你的博客，
              <br />
              自带<span>私人书架</span>。
            </h1>
            <p>从一条划线，写到一本自己的书。</p>
            <div className={s.heroActions}>
              <button className={s.primary} disabled={!data.ready} onClick={() => (back ? book() : read())}>
                <BookOpen size={19} />
                {back ? '翻开我的书' : !first ? '添加文章' : first?.volume.at ? '继续阅读' : '开始阅读'}
                <ArrowRight size={17} />
              </button>
              {back ? (
                <button className={s.secondary} onClick={write}>
                  <PenLine size={18} />
                  写下一句
                </button>
              ) : (
                <Link className={s.secondary} href="/admin">
                  <PenLine size={18} />
                  写博客
                </Link>
              )}
            </div>
          </div>
          <Cover
            turns={turns}
            flip={(direction) => setTurns((n) => n + direction)}
            open={() => {
              if (data.ready) {
                if (back) book();
                else read();
              }
            }}
          />
        </div>
      </section>
      <BookShowcase userId={userId} />
      {data.error && (
        <div className={s.alert} role="alert">
          {data.error}　
          <button className="underline underline-offset-4" onClick={data.retry}>
            重新加载
          </button>
        </div>
      )}
      <section id="today" className={s.today}>
        <div className={s.wrap}>
          <div className={s.sectionHead}>
            <div>
              <div className={s.meta}>
                <Sun size={17} />
                {today}
              </div>
              <h2>今天，留多久给自己？</h2>
            </div>
            <div className={s.duration} role="group" aria-label="今天的阅读时间">
              {[3, 10, 30].map((num) => (
                <button
                  key={num}
                  aria-pressed={minutes === num}
                  onClick={() => {
                    setMinutes(num);
                  }}
                >
                  {num} 分钟
                </button>
              ))}
            </div>
          </div>
          <div className={s.agenda} key={minutes}>
            <div className={s.list}>
              <div className={s.spread}>
                <h3>今日阅读</h3>
                <small aria-live="polite">
                  <Clock3 size={14} />
                  {schedule.length
                    ? '预计 ' +
                      (schedule.reduce((t, p) => t + p.minutes, 0) + (review && minutes > 3 ? 1 : 0)) +
                      ' 分钟'
                    : '暂时没有未读内容'}
                </small>
              </div>
              {schedule.map((item, i) => (
                <button
                  className={s.story}
                  key={item.volume.id}
                  onClick={() => read(schedule.slice(i))}
                  disabled={!data.ready}
                >
                  <i data-number={i} />
                  <span>
                    <b>{item.volume.title}</b>
                    <small>
                      {item.volume.id.startsWith('daily-')
                        ? '原创试读'
                        : item.volume.at
                          ? '已读 ' + Math.floor((100 * item.volume.at) / item.volume.size) + '%'
                          : '书架待阅'}
                    </small>
                  </span>
                  <small>{item.minutes} 分钟</small>
                  <ChevronRight size={17} />
                </button>
              ))}
              {!first && <div className={s.empty}>都读完了。再添一篇？</div>}
              {review && minutes > 3 && (
                <button className={s.story} onClick={() => book(review.id)}>
                  <Feather size={24} />
                  <span>
                    <b>{review.body || review.quote}</b>
                    <small>回看 · {dayKey(review.date)}</small>
                  </span>
                  <small>1 分钟</small>
                  <ChevronRight size={17} />
                </button>
              )}
              <div className={s.actions}>
                <button onClick={() => inbox('article')}>
                  <Plus size={16} />
                  添加文章
                </button>
                <button onClick={() => inbox('link')}>
                  <Link2 size={16} />
                  收藏链接
                </button>
                <Link href="/library?upload=book">
                  <LibraryBig size={16} />
                  导入我的书
                </Link>
              </div>
            </div>
            <aside className={s.memory}>
              <div className={s.meta}>
                <Bookmark size={16} />
                {review ? '过去的你写道' : '读过的世界'}
              </div>
              <blockquote>
                {review?.body || review?.quote || '留给明天的最好礼物，是一个可以立刻开始的动作。'}
              </blockquote>
              <small>{review ? dayKey(review.date) : '《窗边的工作台》 · 原创节选'}</small>
              <button
                className={s.textButton}
                onClick={() => {
                  if (review) book(review.id);
                  else {
                    const v = data.books.find((b) => b.title === samples[2].title) || samples[2];
                    read([{ volume: { ...v, at: 0 }, minutes, limit: minutes * data.speed }]);
                  }
                }}
              >
                {review ? '写下今天的回答' : '读一读这篇'} <ArrowRight size={16} />
              </button>
            </aside>
          </div>
        </div>
      </section>
      <JournalSection data={data} now={now} storage={storage} book={book} magazine={magazine}>
        {modal !== 'inbox' && form}
      </JournalSection>
      <PrivacyStrip />
      {modal === 'reader' && (
        <Session
          key={queue[0].volume.id}
          data={data}
          volume={queue[0].volume}
          limit={queue[0].limit}
          close={close}
          openBook={book}
          next={queue.length > 1 ? () => read(queue.slice(1)) : undefined}
          review={review && minutes > 3 ? () => book(review.id) : undefined}
        />
      )}
      {modal === 'inbox' && (
        <Panel
          close={() => {
            if (!pending) close();
          }}
          title="我的收藏与记录"
        >
          <div className={j.modal}>
            {form}
            <p className={j.privacy}>
              <LockKeyhole size={13} />
              {storage}
            </p>
          </div>
        </Panel>
      )}
      {modal === 'book' && (
        <PersonalBook
          initial={page}
          data={data}
          close={close}
          compose={write}
          magazine={magazine}
          resumeLocal={resumeLocal}
        />
      )}
      {modal === 'issue' && <Magazine data={data} close={close} open={book} resumeLocal={resumeLocal} />}
    </div>
  );
}
