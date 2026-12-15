'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Check, Loader2, Plus, Search, X } from 'lucide-react';
import { useAllHighlights } from '@/lib/hooks/use-library';
import { EVIDENCE_ROLES, type EvidenceRole, type SynthesisInput } from '@/lib/synthesis';
import styles from './synthesis.module.css';

const empty: SynthesisInput = { question: '', conclusion: '', sources: [] };
export default function SynthesisWorkbench({ userId, initial }: { userId: string; initial: string[] }) {
  const { highlights, isLoading, error, mutate } = useAllHighlights(userId);
  const [draft, setDraft] = useState<SynthesisInput>(empty);
  const [ready, setReady] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const requestId = useRef<string | null>(null);
  const busy = useRef(false);
  const storageKey = `ink-viewpoint:${userId}`;
  useEffect(() => {
    let restored = empty;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw);
        const value = saved.draft ?? saved;
        if (typeof saved.requestId === 'string' && /^[a-f0-9-]{36}$/.test(saved.requestId))
          requestId.current = saved.requestId;
        if (
          typeof value.question === 'string' &&
          typeof value.conclusion === 'string' &&
          Array.isArray(value.sources)
        ) {
          restored = {
            question: value.question.slice(0, 120),
            conclusion: value.conclusion.slice(0, 10000),
            sources: value.sources
              .filter(
                (s: { id?: unknown; role?: unknown }) =>
                  s &&
                  typeof s.id === 'string' &&
                  typeof s.role === 'string' &&
                  Object.hasOwn(EVIDENCE_ROLES, s.role),
              )
              .slice(0, 24),
          };
        }
      }
    } catch {
      /* The workbench remains usable without browser storage. */
    }
    const additions = initial.filter((id) => !restored.sources.some((source) => source.id === id));
    const combined = [...restored.sources, ...additions.map((id) => ({ id, role: 'support' as const }))];
    if (additions.length) requestId.current = null;
    restored = { ...restored, sources: combined.slice(0, 24) };
    queueMicrotask(() => {
      if (combined.length > 24) setMessage('已保留前 24 条笔记，请移除部分后再添加');
      setDraft(restored);
      setReady(true);
    });
  }, [storageKey, initial]);
  useEffect(() => {
    if (ready && !savedId) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ draft, requestId: requestId.current }));
      } catch {
        /* optional session recovery */
      }
    }
  }, [draft, ready, savedId, storageKey]);
  const change = (next: SynthesisInput) => {
    setDraft(next);
    setSavedId(null);
    requestId.current = null;
    setMessage('');
  };
  const selected = useMemo(() => new Map(draft.sources.map((s) => [s.id, s.role])), [draft.sources]);
  const visible = highlights.filter((h) =>
    `${h.text} ${h.note ?? ''} ${h.book.title}`.toLowerCase().includes(search.toLowerCase()),
  );
  const assign = (id: string, role?: EvidenceRole) => {
    if (!selected.has(id) && draft.sources.length >= 24) {
      setMessage('最多选择 24 条笔记');
      return;
    }
    change({
      ...draft,
      sources: role
        ? [...draft.sources.filter((s) => s.id !== id), { id, role }]
        : draft.sources.filter((s) => s.id !== id),
    });
  };
  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setMessage('');
    requestId.current ??= crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ draft, requestId: requestId.current }));
    } catch {
      /* optional retry recovery */
    }
    try {
      const response = await fetch('/api/library/synthesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, requestId: requestId.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || '保存失败');
      setSavedId(result.data.id);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* optional session recovery */
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '网络连接失败，请重试');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <Link href="/library/notes">
          <ArrowLeft size={18} />
          我的笔记
        </Link>
        <h1 className="inkHeading">整理观点</h1>
      </header>
      {!ready || isLoading ? (
        <div className={styles.status}>
          <Loader2 className="animate-spin" />
          加载笔记…
        </div>
      ) : error ? (
        <div className={styles.status} role="alert">
          笔记加载失败<button onClick={() => mutate()}>重新加载</button>
        </div>
      ) : !highlights.length && !draft.sources.length ? (
        <div className={styles.empty}>
          <h2>从第一条划线开始</h2>
          <p>选一句话，记下你的想法，就能把它写成带出处的草稿。</p>
          <Link href="/excerpt">
            读节选，写下想法
            <ArrowUpRight size={16} />
          </Link>
        </div>
      ) : (
        <>
          <fieldset disabled={saving} className={styles.fields}>
            <label className={styles.question}>
              <input
                aria-label="讨论的问题"
                value={draft.question}
                maxLength={120}
                onChange={(e) => change({ ...draft, question: e.target.value })}
                placeholder="写下要探讨的问题…"
              />
            </label>
            <div className={styles.layout}>
              <section className={styles.library}>
                <div className={styles.sectionTop}>
                  <h2>选择笔记</h2>
                  <span>{draft.sources.length} / 24</span>
                </div>
                <label className={styles.search}>
                  <Search size={17} />
                  <input
                    aria-label="搜索笔记"
                    placeholder="搜索内容或书名"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <div className={styles.sourceList}>
                  {visible.map((h) => (
                    <article key={h.id} className={styles.source} data-selected={selected.has(h.id)}>
                      <span>{h.book.title}</span>
                      <blockquote>{h.text}</blockquote>
                      {h.adopted && <p>此处引用原文 · 已另存 V{h.adopted.number} 依据</p>}
                      {h.note && <p>{h.note}</p>}
                      <div>
                        <Link href={`/library/notes/${h.id}`} target="_blank">
                          回看笔记
                          <ArrowUpRight size={13} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => assign(h.id, selected.has(h.id) ? undefined : 'support')}
                          aria-label={`${selected.has(h.id) ? '移除' : '选择'}笔记：${h.text.slice(0, 24)}`}
                        >
                          {selected.has(h.id) ? <Check size={17} /> : <Plus size={17} />}
                        </button>
                      </div>
                    </article>
                  ))}
                  {!visible.length && <p className={styles.noResults}>没有匹配的笔记</p>}
                </div>
              </section>
              <section className={styles.board}>
                <div className={styles.columns}>
                  {(Object.entries(EVIDENCE_ROLES) as [EvidenceRole, string][]).map(([role, label]) => (
                    <div key={role} className={styles.column}>
                      <h2>
                        <i data-role={role} />
                        {label}
                      </h2>
                      {draft.sources
                        .filter((s) => s.role === role)
                        .map((s) => {
                          const source = highlights.find((h) => h.id === s.id);
                          return (
                            <article className={styles.evidence} key={s.id}>
                              <button
                                type="button"
                                className={styles.remove}
                                aria-label={`移除${source?.book.title ?? '失效笔记'}的证据`}
                                onClick={() => assign(s.id)}
                              >
                                <X size={14} />
                              </button>
                              <p>{source?.text ?? '这条笔记已不可用，请移除'}</p>
                              <span>{source?.book.title}</span>
                              <select
                                aria-label={`调整${source?.book.title ?? '笔记'}的分组`}
                                value={role}
                                onChange={(e) => assign(s.id, e.target.value as EvidenceRole)}
                              >
                                {Object.entries(EVIDENCE_ROLES).map(([key, value]) => (
                                  <option key={key} value={key}>
                                    {value}
                                  </option>
                                ))}
                              </select>
                            </article>
                          );
                        })}
                      {!draft.sources.some((s) => s.role === role) && (
                        <div className={styles.placeholder}>暂无证据</div>
                      )}
                    </div>
                  ))}
                </div>
                <label className={styles.conclusion}>
                  我的判断
                  <textarea
                    value={draft.conclusion}
                    maxLength={10000}
                    rows={6}
                    placeholder="比较这些证据后，你怎么看？"
                    onChange={(e) => change({ ...draft, conclusion: e.target.value })}
                  />
                </label>
              </section>
            </div>
          </fieldset>
          <div className={styles.saveBar}>
            <span role="status">
              {message || (savedId ? '草稿已保存，引用已附上' : `${draft.sources.length} 条引用`)}
            </span>
            {savedId ? (
              <Link className={styles.save} href={`/admin?draft=${encodeURIComponent(savedId)}`}>
                打开草稿
                <ArrowUpRight size={17} />
              </Link>
            ) : (
              <button
                type="button"
                className={styles.save}
                disabled={
                  saving ||
                  !draft.question.trim() ||
                  !draft.sources.length ||
                  draft.sources.some((s) => !highlights.some((h) => h.id === s.id))
                }
                onClick={save}
              >
                {saving ? <Loader2 size={17} className="animate-spin" /> : null}保存为写作草稿
                <ArrowUpRight size={17} />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
