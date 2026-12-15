import { useRef, useState } from 'react';
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { guestBackup, parseGuestBackup, mergeGuestBackup } from '@/lib/guest-backup';
import { downloadFile } from '@/lib/download';
import { dayKey } from '@/lib/journal';
import { useConfirm } from '../ConfirmDialog';
import type { Daily } from './useDaily';
import j from './journal.module.css';

export default function GuestBackup({ data }: { data: Daily }) {
  const confirm = useConfirm();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const hasData = data.books.length > 0 || data.entries.length > 0;

  async function restore(source: File) {
    setBusy(true);
    setMessage('');
    try {
      if (source.size > 25 * 1024 * 1024) throw Error('备份超过 25 MB，请检查文件。');
      const incoming = parseGuestBackup(await source.text());
      const merged = mergeGuestBackup(data, incoming);
      const books = merged.books.length - data.books.length;
      const entries = merged.entries.length - data.entries.length;
      if (!books && !entries) return setMessage('没有需要新增的资料，本机内容已保留。');
      if (
        !(await confirm({
          title: '恢复本机备份？',
          description:
            '将添加 ' +
            books +
            ' 篇文章和 ' +
            entries +
            ' 条记录。重复内容保留本机版本和当前进度，文件不会上传。',
          confirmText: '合并到本机',
        }))
      )
        return;
      data.local((snapshot) => Object.assign(snapshot, mergeGuestBackup(snapshot, incoming)));
      setMessage('备份已恢复，可到私人书架继续阅读。');
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function clearGuest() {
    setMessage('');
    if (
      !(await confirm({
        title: '清空访客数据？',
        description:
          '将永久删除本机 ' +
          data.books.length +
          ' 篇文章、阅读进度和 ' +
          data.entries.length +
          ' 条记录。Markdown 不含文章全文和阅读进度，建议先点击「备份本机资料」。',
        confirmText: '清空数据',
        variant: 'destructive',
      }))
    )
      return;
    try {
      data.local((snapshot) => {
        if (guestBackup(snapshot) !== guestBackup(data)) throw Error('本机内容已变化，请刷新后再试。');
        snapshot.books = [];
        snapshot.entries = [];
      });
      setMessage('已清空本机访客资料。');
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <>
      <button
        disabled={!hasData || busy}
        title="下载包含文章、阅读进度和记录的 JSON 文件，请妥善保管"
        onClick={() => {
          downloadFile('我的书-本机备份-' + dayKey(), guestBackup(data), 'json', 'application/json');
          setMessage('备份含文章全文、进度和记录，请妥善保管 JSON 文件。');
        }}
      >
        <Archive size={16} />
        备份本机资料
      </button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="选择本机备份"
        onChange={(e) => {
          const source = e.target.files?.[0];
          e.target.value = '';
          if (source) void restore(source);
        }}
      />
      <button disabled={!data.ready || busy} onClick={() => file.current?.click()}>
        <ArchiveRestore size={16} />
        恢复备份
      </button>
      {hasData && (
        <button disabled={busy} className={j.clear} onClick={clearGuest}>
          <Trash2 size={15} />
          清空访客数据
        </button>
      )}
      {message && (
        <span role="status" className={j.backupMessage}>
          {message}
        </span>
      )}
    </>
  );
}
