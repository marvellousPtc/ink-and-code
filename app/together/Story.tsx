import Link from 'next/link';
import type { ReadingMode } from './Cover';
import { stories, lastPage } from '@/lib/story';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  LoaderCircle,
  RotateCcw,
  ChevronDown,
  LockKeyhole,
  Heart,
} from 'lucide-react';
import { activities } from './activities';
import Scene, { type SceneName, type Page } from './Scene';
import s from './together.module.css';

export function Panel({
  scene,
  page,
  tag,
  title,
  children,
}: {
  scene: SceneName;
  page?: Page;
  tag: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [scene, page]);
  return (
    <section className={s.spread} aria-labelledby="story-heading">
      <Scene scene={scene} page={page} />
      <div className={s.copy}>
        <div className={s.head}>{tag}</div>
        <h1 id="story-heading" tabIndex={-1} ref={heading}>
          {title}
        </h1>
        {children}
      </div>
    </section>
  );
}

export function Action({
  children,
  onClick,
  primary = false,
  busy = false,
  disabled = false,
  icon,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
  busy?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      className={s.action}
      type="button"
      data-primary={primary}
      disabled={busy || disabled}
      onClick={onClick}
    >
      {children}
      {busy ? <LoaderCircle size={18} className="animate-spin" /> : (icon ?? <ArrowRight size={19} />)}
    </button>
  );
}

type WishProps = {
  mode: ReadingMode | 'guest';
  submit: (wishes: number) => void;
  busy?: boolean;
  error?: string;
};

export function Wishes({ mode, submit, busy, error }: WishProps) {
  const [mask, setMask] = useState(0);
  const guest = mode === 'guest';
  const solo = mode === 'solo';
  const count = activities.filter((item) => mask & item.bit).length;
  const label = guest
    ? '揭晓共同心愿'
    : solo
      ? '看看我的心愿'
      : mode === 'pass'
        ? '藏好选择，交给朋友'
        : '生成邀请链接';
  return (
    <Panel
      scene={guest ? 'street' : 'station'}
      page={guest ? 1 : 0}
      tag={
        solo ? (
          '一个人试读 · 仅自己可见'
        ) : guest ? (
          <>
            <Check size={16} />
            朋友已选好
            <ArrowRight size={14} />
            轮到你了
          </>
        ) : (
          <>
            <b>你先选</b>
            <ArrowRight size={14} />
            朋友选
            <ArrowRight size={14} />
            看共同心愿
          </>
        )
      }
      title="想和朋友一起做什么？"
    >
      <div className={s.hint}>
        <LockKeyhole size={15} />
        {solo ? '可多选，试读不会发出邀请。' : '可多选，只揭晓你们都选的。'}
      </div>
      <div role="group" aria-label="选择心愿，可多选" className={s.grid}>
        {activities.map(({ bit, Icon, name }) => {
          const selected = !!(mask & bit);
          return (
            <button
              type="button"
              aria-pressed={selected}
              disabled={busy}
              onClick={() => setMask((value) => value ^ bit)}
              key={bit}
            >
              <Icon size={23} strokeWidth={1.8} />
              {name}
              {selected && (
                <span className={s.tick}>
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <Action primary busy={busy} disabled={!mask} onClick={() => submit(mask)}>
        <span className={s.next} aria-live="polite">
          {label}
          {count > 0 && <small>已选 {count} 项</small>}
        </span>
      </Action>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

export function CopyButton({
  text,
  label,
  primary = true,
}: {
  text: string;
  label: string;
  primary?: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  return (
    <>
      <Action
        primary={primary}
        icon={status === 'copied' ? <Check size={18} /> : <Copy size={17} />}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setStatus('copied');
          } catch {
            setStatus('manual');
          }
        }}
      >
        <span aria-live="polite">{status === 'copied' ? '已复制' : label}</span>
      </Action>
      {status === 'manual' && (
        <label className={s.meta}>
          请选中并复制
          <input className={s.manual} readOnly onFocus={(e) => e.target.select()} value={text} />
        </label>
      )}
    </>
  );
}

type ResultProps = {
  matches: number;
  mode: 'solo' | 'pass' | 'host' | 'invite';
  restart: () => void;
};

export function Finale({ matches, mode, restart }: ResultProps) {
  const solo = mode === 'solo';
  const items = activities.filter((item) => item.bit & matches);
  const [selected, select] = useState(0);
  const current = items[selected];
  const message = current?.invite ?? '刚刚读到那句“等有空，聚一聚”，就想到了你。最近过得怎么样？';
  const pages = mode === 'pass' ? stories : mode === 'solo' ? [lastPage] : [stories[mode === 'host' ? 1 : 0]];
  return (
    <Panel
      scene={solo ? 'street' : 'reunited'}
      page={solo ? 1 : 'last'}
      tag={
        <>
          <Heart size={17} fill="var(--yellow)" stroke="var(--ink)" />
          {solo ? '一个人试读 · 仅自己可见' : '双人共读 · 共同心愿'}
        </>
      }
      title={
        solo ? (
          '我的心愿'
        ) : items.length ? (
          <>
            你们有 <mark>{items.length}</mark> 个共同心愿
          </>
        ) : (
          '这次没选到同一件事'
        )
      }
    >
      {items.length > 0 && (
        <div className={s.matches} role="group" aria-label="选择一项查看邀约">
          {items.map(({ name, bit, Icon }, i) => (
            <button key={bit} type="button" aria-pressed={i === selected} onClick={() => select(i)}>
              <Icon size={17} />
              {name}
            </button>
          ))}
        </div>
      )}
      <div className={s.opener}>
        <span>{current ? '可以这样约' : '先聊聊近况吧'}</span>
        <p aria-live="polite">{message}</p>
        <CopyButton key={message} text={message} label={current ? '复制这句邀约' : '复制这句开场白'} />
      </div>
      <div className={s.rows}>
        <details className={s.exchange}>
          <summary>
            {mode === 'pass' ? '交换视角，读完整个故事' : solo ? '读故事的结尾' : '看看对方读到的那一页'}
            <ChevronDown size={17} />
          </summary>
          {pages.map((page) => (
            <div key={page.title}>
              <h2>{page.title}</h2>
              <div className={s.text}>
                <p>{page.paragraphs.join('')}</p>
                <p>
                  <mark>{page.message}</mark>
                </p>
              </div>
            </div>
          ))}
        </details>
        <div className={s.options}>
          <Link className={s.light} href="/excerpt?read=story">
            摘一句，写下感受 <ArrowRight size={15} />
          </Link>
          <button type="button" className={s.light} onClick={restart}>
            再读一次 <RotateCcw size={15} />
          </button>
        </div>
      </div>
    </Panel>
  );
}
