'use client';
import { useEffect, useRef, useState } from 'react';
import {
  acceptedImportTypes,
  editFileTitle,
  emptyFileTitle,
  importFileError,
  titleForFile,
} from '@/lib/import-title';
import { useConfirm } from '../components/ConfirmDialog';
import { CloudUpload, FileText, Loader2, X, Upload, LockKeyhole } from 'lucide-react';

type UploadProps = {
  mode: 'personal' | 'baseline' | 'revision';
  owner?: string;
  bookId?: string;
  trackId?: string;
  version?: number;
  stored?: boolean;
  startWithFile?: boolean;
  onClose: () => void;
  onSuccess: (id: string) => void;
};
export default function DocumentDialog({
  mode,
  owner,
  bookId,
  trackId,
  version,
  stored,
  startWithFile,
  onClose,
  onSuccess,
}: UploadProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState(stored ? 'stored' : startWithFile ? 'file' : 'paste');
  const confirm = useConfirm();
  const [pasteTitle, setPasteTitle] = useState('');
  const [fileTitle, setFileTitle] = useState(emptyFileTitle);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const title = kind === 'file' ? fileTitle.value : pasteTitle;
  function setTitle(value: string) {
    if (kind === 'file') setFileTitle(editFileTitle(value));
    else setPasteTitle(value);
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef('');
  const personal = mode === 'personal';
  const heading = {
    personal: '导入私人书架',
    baseline: '建立原版',
    revision: '导入新版',
  }[mode];
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function selectFile(files: FileList) {
    if (pending) return;
    const message = importFileError(files, personal);
    const next = message ? null : files[0];
    request.current = '';
    setError(message);
    setFile(next);
    setFileTitle((current) => titleForFile(current, next?.name));
  }

  async function cancel() {
    if (pending) return;
    if (
      (body || pasteTitle || fileTitle.value || file) &&
      !(await confirm({
        title: '放弃本次导入？',
        description: '已经粘贴的内容和文件选择将被清除，本机原文件不受影响。',
        cancelText: '继续编辑',
        confirmText: '放弃导入',
        variant: 'destructive',
      }))
    )
      return;
    onClose();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    if (kind === 'file') {
      if (!file) {
        setError('请选择或拖入一个文件');
        return;
      }
      form.set('file', file);
    }
    setPending(true);
    setError('');
    try {
      if (personal) {
        if (!owner) throw Error('登录状态已改变，请刷新重试');
        form.set('purpose', 'private-reading');
        form.set('owner', owner);
      }
      if (kind === 'paste')
        form.set('file', new File([String(form.get('text'))], '正文.txt', { type: 'text/plain' }));
      form.delete('text');
      if (kind === 'stored') form.set('stored', 'true');
      if (bookId) form.set('bookId', bookId);
      if (trackId && version) {
        form.set('trackId', trackId);
        form.set('expectedVersion', String(version));
        request.current ||= crypto.randomUUID();
        form.set('requestId', request.current);
      }
      const url = personal ? 'personal' : mode === 'baseline' ? 'changes' : 'changes/version';
      const response = await fetch('/api/library/' + url, { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok || !result.data?.id) throw new Error(result.message || '导入失败，请重试');
      onSuccess(result.data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : '导入失败，请重试');
      setPending(false);
    }
  }
  return (
    <dialog
      className="inkDialog inkPanel"
      ref={dialog}
      aria-label={heading}
      onCancel={(e) => {
        e.preventDefault();
        void cancel();
      }}
    >
      <div className="rowBetween">
        <h2>{heading}</h2>
        <button aria-label="关闭" className="iconButton" disabled={pending} onClick={cancel}>
          <X size={18} />
        </button>
      </div>
      <form
        onSubmit={submit}
        onChangeCapture={() => {
          request.current = '';
          setError('');
        }}
      >
        <div className="rounded-xl bg-secondary px-4 py-3 text-sm leading-6">
          <strong>
            <LockKeyhole size={15} className="inline mr-1 align-[-2px]" />
            {personal ? '仅你的账号能在书架打开' : '仅你的账号可查看追踪记录'}
          </strong>
          <p>
            {personal
              ? '确认后上传到服务器。PDF 保存原件，EPUB 保存章节、书内插图和支持的排版，其他格式保存正文。阅读进度和笔记随账号同步。'
              : '服务器将单独保存本次版本的正文和引用快照。删除书架原文后，仍需单独删除追踪记录。'}
          </p>
          <a href="/privacy#books" target="_blank" rel="noreferrer" className="underline underline-offset-4">
            存储与删除说明 ↗
          </a>
        </div>
        <div className="pillTabs w-fit">
          {[...(stored ? [['stored', '已解析正文']] : []), ['paste', '粘贴文字'], ['file', '选择文件']].map(
            ([value, label]) => (
              <button
                key={value}
                type="button"
                disabled={pending}
                aria-pressed={kind === value}
                onClick={() => {
                  setKind(value);
                  request.current = '';
                  setError('');
                }}
              >
                {label}
              </button>
            ),
          )}
        </div>
        {kind !== 'stored' && (
          <input
            required={personal}
            className="inkField w-full"
            name={personal ? 'title' : 'label'}
            placeholder={
              personal ? (kind === 'file' ? '选择文件后自动填入书名' : '资料标题') : '版本名称（选填）'
            }
            aria-label={personal ? '资料标题' : '版本名称'}
            maxLength={120}
            disabled={pending}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
        {kind === 'paste' && (
          <textarea
            className="inkField"
            name="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-label="资料正文"
            placeholder="粘贴资料正文…"
            rows={8}
            required
            disabled={pending}
            maxLength={500000}
          />
        )}
        {kind === 'file' && (
          <ImportFilePicker file={file} personal={personal} disabled={pending} onSelect={selectFile} />
        )}
        <label className="flex gap-2 items-start text-sm leading-6 cursor-pointer">
          <input type="checkbox" className="mt-1.5 shrink-0" required disabled={pending} />
          我有权上传和使用这份资料，同意按以上方式保存。
        </label>
        {error && (
          <p role="alert" className="inkError">
            {error}
          </p>
        )}
        <button className="inkButton" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {pending ? '正在处理…' : personal ? '上传并阅读' : mode === 'baseline' ? '开始追踪' : '对比引用'}
        </button>
      </form>
    </dialog>
  );
}

function ImportFilePicker({ file, personal, disabled, onSelect }: {
  file: File | null;
  personal: boolean;
  disabled: boolean;
  onSelect: (files: FileList) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function previewDrop(e: React.DragEvent<HTMLButtonElement>) {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
    setDragging(!disabled);
  }

  return (
    <div className="grid gap-2">
      <input
        ref={picker}
        hidden
        disabled={disabled}
        type="file"
        accept={acceptedImportTypes(personal)}
        onChange={(e) => {
          if (e.currentTarget.files?.length) onSelect(e.currentTarget.files);
          // The same file can be selected again after a drop or a validation error.
          e.currentTarget.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        title={file?.name}
        className={`flex min-h-16 min-w-0 items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors disabled:opacity-60 enabled:cursor-pointer ${
          dragging
            ? 'border-primary bg-secondary'
            : 'border-muted/50 bg-secondary/20 enabled:hover:border-primary enabled:hover:bg-secondary/50'
        }`}
        onClick={() => picker.current?.click()}
        onDragEnter={previewDrop}
        onDragOver={previewDrop}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) onSelect(e.dataTransfer.files);
        }}
      >
        {file && !dragging ? (
          <FileText className="pointer-events-none shrink-0" size={19} />
        ) : (
          <CloudUpload className="pointer-events-none shrink-0" size={21} />
        )}
        <span aria-live="polite" className="pointer-events-none flex min-w-0 items-center gap-2">
          {dragging ? (
            <span className="font-medium">松开即可选择文件</span>
          ) : file ? (
            <>
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 font-medium underline underline-offset-4">重新选择</span>
            </>
          ) : (
            <>
              <span className="font-medium">点击选择文件</span>
              <span className="text-muted">或拖拽到这里</span>
            </>
          )}
        </span>
      </button>
      <p>
        {personal ? 'PDF、' : ''}文字版 EPUB、TXT、Markdown、HTML。单份限 8 MB，提取正文限 50 万字。
        {personal ? '每个账号可导入 100 份资料。' : ''}
      </p>
    </div>
  );
}
