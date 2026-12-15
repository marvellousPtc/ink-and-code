'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useSWRConfig } from 'swr';

export default function WriteFromNote({
  noteId,
  className = 'inkButton',
}: {
  noteId: string;
  className?: string;
}) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function open() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/library/note-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noteId }),
      });
      const result = await res.json();
      if (!res.ok || !result.data?.id) {
        setError(result.message || '没能打开草稿，请重试');
        return;
      }
      void mutate((key) => typeof key === 'string' && key.startsWith('/api/article/list'));
      router.push('/admin?draft=' + encodeURIComponent(result.data.id));
    } catch {
      setError('没能打开草稿，请重试');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={open} disabled={busy}>
        从这条笔记写作 {busy ? <Loader2 className="animate-spin" size={17} /> : <ArrowRight size={17} />}
      </button>
      {error && (
        <span role="alert" className="inkError">
          {error}
        </span>
      )}
    </>
  );
}
