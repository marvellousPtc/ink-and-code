import { useCallback, useEffect, useState } from 'react';

export const empty = { body: '', title: '', url: '' };
const initial = { note: empty, link: empty, article: empty };
export type Mode = keyof typeof initial;
const modes = Object.keys(initial) as Mode[];
const filled = (d: typeof empty) => Boolean(d.title || d.url || d.body);

export function useJournalDrafts(userId?: string) {
  const prefix = 'ink:journal-draft:' + (userId || 'guest') + ':';
  const [drafts, setDrafts] = useState(initial);
  const [restored, setRestored] = useState<Mode[]>([]);
  const [failed, setFailed] = useState<Mode[]>([]);

  useEffect(() => {
    const saved = { ...initial };
    const errors: Mode[] = [];
    for (const mode of modes) {
      try {
        const raw = sessionStorage.getItem(prefix + mode);
        if (!raw) continue;
        const d = JSON.parse(raw);
        if (![d.body, d.title, d.url].every((v) => typeof v === 'string')) throw Error();
        saved[mode] = { body: d.body, title: d.title, url: d.url };
      } catch {
        errors.push(mode);
      }
    }
    setDrafts(saved);
    setRestored(modes.filter((m) => filled(saved[m])));
    setFailed(errors);
  }, [prefix]);

  const store = useCallback(
    (mode: Mode, next: typeof empty) => {
      setDrafts((current) => ({ ...current, [mode]: next }));
      setRestored((current) => current.filter((m) => m !== mode));
      try {
        if (filled(next)) sessionStorage.setItem(prefix + mode, JSON.stringify(next));
        else sessionStorage.removeItem(prefix + mode);
        setFailed((current) => current.filter((m) => m !== mode));
      } catch {
        setFailed((current) => (current.includes(mode) ? current : [...current, mode]));
      }
    },
    [prefix],
  );

  const discardAll = useCallback(() => {
    for (const mode of modes) store(mode, empty);
  }, [store]);

  return { drafts, store, restored, failed, discardAll, hasDraft: Object.values(drafts).some(filled) };
}
