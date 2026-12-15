import { useEffect, useState } from 'react';
import { Share2, RefreshCw, Link2, ArrowUpRight } from 'lucide-react';
import { type TogetherResult, lifetime } from '@/lib/together';
import { fragment, requestRoom, remember, forget, makeKey, type Room } from './rooms';
import { Action, CopyButton, Finale, Panel, Wishes } from './Story';
import s from './together.module.css';

export function Waiting({
  ticket,
  expires,
  stored,
  cancel,
  refresh,
  busy,
  error,
}: {
  ticket: string;
  expires: number;
  stored: boolean;
  cancel: () => void;
  refresh: () => void;
  busy: boolean;
  error: string;
}) {
  const [confirm, setConfirm] = useState(false);
  const [shareError, setShareError] = useState(false);
  const url = location.origin + '/together' + fragment({ role: 'invite', ticket });
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return (
    <Panel
      scene="station"
      tag={local ? '你的心愿已选好 · 本机预览' : '你的心愿已选好 · 等待朋友选择'}
      title={local ? '试试朋友的视角' : '邀请一位朋友来选'}
    >
      <div className={s.text}>
        <p>
          {local
            ? '本机链接仅供预览。在新标签页替朋友选一次，就能看到共同心愿。'
            : '把链接私发给朋友。等对方选好，这里就会显示共同心愿。'}
        </p>
        <p className={s.meta}>
          {new Date(expires).toLocaleString('zh-CN', {
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}{' '}
          前有效 · {stored ? '可在此浏览器的「共读记录」返回' : '无法本地保存，请保留此页'}
        </p>
      </div>
      <div className={s.rows}>
        {local && (
          <a className={s.action} data-primary="true" href={url} target="_blank" rel="noopener noreferrer">
            在新标签页替朋友选
            <ArrowUpRight size={17} />
          </a>
        )}
        <CopyButton label={local ? '复制本机链接' : '复制邀请链接'} text={url} primary={!local} />
        {!local && typeof navigator.share === 'function' && (
          <Action
            icon={<Share2 size={18} />}
            onClick={async () => {
              try {
                await navigator.share({
                  title: '不约而同 · 下次一定',
                  text: '我选好了想和你一起做的事，来看看我们有没有选到一样的？',
                  url,
                });
              } catch (e) {
                if ((e as Error).name !== 'AbortError') setShareError(true);
              }
            }}
          >
            分享给朋友
          </Action>
        )}
        {shareError && <p className={s.meta}>分享不可用，可复制链接后手动发送。</p>}
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        {confirm ? (
          <div className={s.options}>
            <span>撤回后链接将失效。</span>
            <button type="button" disabled={busy} onClick={() => setConfirm(false)}>
              保留
            </button>
            <button type="button" disabled={busy} onClick={cancel}>
              确认撤回
            </button>
          </div>
        ) : (
          <div className={s.options}>
            <button type="button" disabled={busy} onClick={refresh}>
              <RefreshCw size={14} />
              刷新进度
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirm(true)}>
              撤回邀请
            </button>
          </div>
        )}
      </div>
    </Panel>
  );
}

type OnlineProps = {
  room: Room;
  accessKey?: string;
  stored: boolean;
  restart: () => void;
  onRecordsChange: () => void;
};
export default function Online({ room, accessKey, stored, restart, onRecordsChange }: OnlineProps) {
  const [key] = useState(() => accessKey ?? makeKey());
  const [view, setView] = useState<TogetherResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const ticket = room.ticket;
  const state = view?.state;
  const host = room.role === 'host';
  const expires = view && 'expires' in view ? view.expires : null;
  // Link previews and landing on the invitation never claim it. Poll only
  // while the host is waiting, and immediately after returning to this tab.
  useEffect(() => {
    if (busy || (state && state !== 'waiting')) return;
    if (host && !accessKey) return;
    let live = true,
      running = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      if (!live || running || (state === 'waiting' && document.hidden)) return;
      running = true;
      clearTimeout(timer);
      try {
        const response = await requestRoom({ op: 'status', ticket, key });
        if (live) {
          setView(response);
          setError('');
        }
      } catch {
        if (live) setError('暂时连不上，请稍后重试。');
      } finally {
        running = false;
        if (live && state === 'waiting') timer = setTimeout(check, 5000);
      }
    };
    const visible = () => {
      if (!document.hidden) check();
    };
    check();
    document.addEventListener('visibilitychange', visible);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [state, ticket, key, refresh, host, accessKey, busy]);

  useEffect(() => {
    // A different tab may have claimed the invitation and saved its own key.
    if (state === 'unavailable' || state === 'cancelled') {
      forget(room);
      queueMicrotask(onRecordsChange);
    }
    if (!expires) return;
    const timer = setTimeout(
      () => setView({ state: 'unavailable' }),
      Math.min(lifetime, Math.max(0, expires - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [room, state, expires, onRecordsChange]);

  async function finish(wishes?: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await requestRoom(
        wishes !== undefined ? { op: 'submit', ticket, key, wishes } : { op: 'cancel', ticket, key },
      );
      if (wishes !== undefined && result.state === 'finished') {
        remember({ ...room, key, expires: result.expires });
        onRecordsChange();
      }
      setView(result);
    } catch {
      setError('未能确认结果，请检查网络后重试。');
    } finally {
      setBusy(false);
    }
  }
  if (host && !accessKey)
    return (
      <Panel scene="station" tag="不约而同" title="请回到发起邀请的浏览器">
        <div className={s.text}>这里找不到发起人的本机记录。给朋友的链接需要在等待页单独复制。</div>
        <Action primary onClick={restart}>
          从头阅读
        </Action>
      </Panel>
    );
  if (!view)
    return (
      <Panel scene={host ? 'station' : 'street'} tag="不约而同" title={error ? '连接中断' : '正在翻开故事…'}>
        {error && (
          <>
            <p className={s.text}>{error}</p>
            <Action onClick={() => setRefresh((n) => n + 1)}>重新连接</Action>
          </>
        )}
      </Panel>
    );
  if (view.state === 'finished') return <Finale mode={room.role} matches={view.matches} restart={restart} />;
  if (view.state === 'waiting')
    return (
      <Waiting
        ticket={ticket}
        expires={view.expires}
        busy={busy}
        cancel={() => finish()}
        refresh={() => setRefresh((n) => n + 1)}
        stored={stored}
        error={error}
      />
    );
  if (view.state === 'open' && !host) {
    return <Wishes mode="guest" busy={busy} error={error} submit={finish} />;
  }
  return (
    <Panel
      scene="street"
      tag="不约而同"
      title={
        view.state === 'cancelled' ? '邀请已撤回' : view.state === 'used' ? '这篇故事已经读完' : '邀请已失效'
      }
    >
      <div className={s.text}>
        {view.state === 'cancelled'
          ? '原链接已失效，你可以重新开始。'
          : view.state === 'used'
            ? '这份邀请已经有人回应了。参与者可以在原浏览器查看共同心愿。'
            : '链接可能已过期或被撤回。'}
      </div>
      <Action primary icon={<Link2 size={18} />} onClick={restart}>
        重新发起共读
      </Action>
    </Panel>
  );
}
