'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, History, Undo2, X } from 'lucide-react';
import Cover, { type ReadingMode } from './Cover';
import BrandMark from '../components/BrandMark';
import { sharedWishes } from '@/lib/together';
import { Action, Finale, Panel, Wishes } from './Story';
import Online from './Online';
import {
  fragment,
  makeKey,
  parseLink,
  recentRooms,
  remember,
  requestRoom,
  type RecordEntry,
  type Room,
} from './rooms';
import s from './together.module.css';

type Step =
  | { name: 'first' }
  | { name: 'handoff' | 'second'; wishes: number }
  | { name: 'result'; matches: number };

function Story({
  mode,
  onInvite,
  restart,
}: {
  mode: ReadingMode;
  onInvite: (entry: RecordEntry) => void;
  restart: () => void;
}) {
  const [step, go] = useState<Step>({ name: 'first' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<{ key: string; wishes: number } | null>(null);
  async function invite(wishes: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (pending.current?.wishes !== wishes) pending.current = { key: makeKey(), wishes };
      const { key } = pending.current;
      const result = await requestRoom({ op: 'create', key, wishes });
      if (result.state !== 'waiting' && result.state !== 'finished') throw new Error();
      onInvite({ role: 'host', ticket: result.ticket, expires: result.expires, key });
    } catch {
      setError('邀请生成失败，请重试或回到封面选择同屏轮流选。');
      setBusy(false);
    }
  }
  switch (step.name) {
    case 'first':
      return (
        <Wishes
          mode={mode}
          busy={busy}
          error={error}
          submit={(wishes) => {
            if (mode === 'invite') return invite(wishes);
            if (mode === 'solo') go({ name: 'result', matches: wishes });
            else go({ name: 'handoff', wishes });
          }}
        />
      );
    case 'handoff':
      return (
        <Panel scene="street" tag="同屏共读 · 你的选择已隐藏" title="把屏幕交给朋友吧">
          <div className={s.text}>朋友选好后，一起看共同心愿。</div>
          <Action primary onClick={() => go({ name: 'second', wishes: step.wishes })}>
            我是朋友，开始选
          </Action>
        </Panel>
      );
    case 'second':
      return (
        <Wishes
          mode="guest"
          submit={(wishes) => go({ name: 'result', matches: sharedWishes(step.wishes, wishes) })}
        />
      );
    case 'result':
      return <Finale mode={mode === 'solo' ? 'solo' : 'pass'} matches={step.matches} restart={restart} />;
  }
}

export default function Together() {
  const [route, setRoute] = useState<{
    room: Room | null;
    access?: string;
    stored: boolean;
    invalid: boolean;
  } | null>(null);
  const [mode, setMode] = useState<ReadingMode | null>(null);
  const [session, setSession] = useState(0);
  const [list, setList] = useState<RecordEntry[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const updateRecords = useCallback(() => setList(recentRooms()), []);
  const load = useCallback((hash: string, entry?: RecordEntry) => {
    const room = parseLink(hash);
    const records = recentRooms();
    const saved = records.find((row) => fragment(row) === hash);
    setList(records);
    setMode(null);
    setRoute({ room, access: entry?.key ?? saved?.key, stored: !!saved, invalid: !!hash && !room });
    setSession((value) => value + 1);
  }, []);
  useEffect(() => {
    const sync = () => load(window.location.hash);
    queueMicrotask(sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener('storage', updateRecords);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('storage', updateRecords);
    };
  }, [load, updateRecords]);
  function navigate(hash = '', entry?: RecordEntry) {
    window.history.replaceState(window.history.state, '', location.pathname + hash);
    load(hash, entry);
  }
  const restart = () => navigate();
  const onCover = route && !route.invalid && !route.room && !mode;
  function created(entry: RecordEntry) {
    remember(entry);
    navigate(fragment(entry), entry);
  }
  return (
    <div className={s.shell}>
      <header className={s.top}>
        <div className={s.brand}>
          <Link href="/" aria-label="Ink and Code 首页">
            <BrandMark />
            Ink&amp;Code
          </Link>
          <span>不约而同</span>
        </div>
        <div className={s.tools}>
          {list.length > 0 && (
            <button
              type="button"
              aria-label="共读记录"
              onClick={() => {
                setList(recentRooms());
                dialog.current?.showModal();
              }}
            >
              <History size={17} />
              <span>共读记录</span>
            </button>
          )}
          {!onCover && route && (
            <button type="button" onClick={restart} aria-label="回到封面">
              <Undo2 size={16} />
              <span>回到封面</span>
            </button>
          )}
        </div>
      </header>
      <div className={s.stage} key={session}>
        {!route ? (
          <div role="status">正在翻开故事…</div>
        ) : route.invalid ? (
          <Panel scene="street" title="邀请链接不完整" tag="不约而同">
            <div className={s.text}>请让朋友重新复制邀请链接。</div>
            <Action primary onClick={restart}>
              从头阅读
            </Action>
          </Panel>
        ) : route.room ? (
          <Online
            room={route.room}
            accessKey={route.access}
            stored={route.stored}
            restart={restart}
            onRecordsChange={updateRecords}
          />
        ) : mode ? (
          <Story mode={mode} onInvite={created} restart={restart} />
        ) : (
          <Cover start={setMode} />
        )}
      </div>
      <footer className={s.bottom}>
        <span>免登录 · 约 1 分钟</span>
        <Link href="/library">
          阅读空间
          <ArrowRight size={14} />
        </Link>
      </footer>
      <dialog
        className={s.records}
        ref={dialog}
        aria-label="共读记录"
        onClick={(e) => {
          if (e.currentTarget === e.target) dialog.current?.close();
        }}
      >
        <div>
          <div className={s.options}>
            <h2>共读记录</h2>
            <button aria-label="关闭共读记录" onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </div>
          <p className={s.meta}>仅显示本机浏览器 48 小时内的链接共读。</p>
          <div className={s.rows}>
            {list.length === 0 && <p>还没有可用的共读记录。</p>}
            {list.map((row) => (
              <button
                className={s.action}
                key={fragment(row)}
                onClick={() => {
                  dialog.current?.close();
                  navigate(fragment(row));
                }}
              >
                <span>
                  《下次一定》 · {row.role === 'host' ? '我发起的' : '朋友邀请的'}
                  <small>{new Date(row.expires).toLocaleString('zh-CN')} 到期</small>
                </span>
                <ArrowRight size={17} />
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}
