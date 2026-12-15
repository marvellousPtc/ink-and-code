import { useEffect, useRef, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import { useConfirm } from '../components/ConfirmDialog';
import { LinkFields, linkEntry } from '../components/daily/LinkFields';
import type { Daily } from '../components/daily/useDaily';

export default function BookmarkDialog({
  journal,
  close,
  saved,
}: {
  journal: Daily;
  close: () => void;
  saved: (title: string, url: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirm = useConfirm();
  const [values, setValues] = useState({ url: '', title: '' });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { url, title } = values;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector('input')?.focus({ preventScroll: true });
    return () => node.close();
  }, []);
  async function cancel() {
    if (pending) return;
    if (
      (url || title) &&
      !(await confirm({
        title: '放弃这条收藏？',
        description: '尚未保存的标题和网址会丢失。',
        cancelText: '继续编辑',
        confirmText: '放弃收藏',
        variant: 'destructive',
      }))
    )
      return;
    close();
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const entry = linkEntry(url, title);
      await journal.save(entry);
      saved(entry.body, entry.url);
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }
  return (
    <dialog
      className="inkDialog inkPanel"
      ref={dialog}
      aria-label="添加收藏"
      onCancel={(e) => {
        e.preventDefault();
        void cancel();
      }}
    >
      <div className="rowBetween">
        <h2>添加收藏</h2>
        <button className="iconButton" aria-label="关闭" onClick={cancel} disabled={pending}>
          <X size={18} />
        </button>
      </div>
      <form onSubmit={submit}>
        <p>{journal.userId ? '链接会保存在私人书架，仅自己可见。' : '访客收藏只保存在此浏览器。'}</p>
        <LinkFields
          {...values}
          pending={pending}
          edit={(patch) => {
            setValues((v) => ({ ...v, ...patch }));
            setError('');
          }}
        />
        {error && (
          <p className="inkError" role="alert">
            {error}
          </p>
        )}
        <button className="inkButton" disabled={!url.trim() || pending || !journal.ready}>
          <Bookmark size={16} />
          {pending ? '保存中…' : '收藏链接'}
        </button>
      </form>
    </dialog>
  );
}
