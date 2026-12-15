// Calendar dates belong to the publication, not the server's local timezone.
export function dayKey(value: string | number | Date = Date.now()) {
  return new Date(+new Date(value) + 8 * 3600000).toISOString().slice(0, 10);
}
export const entryLabels = {
  note: '随手记',
  link: '收藏',
  quote: '读书笔记',
  reply: '后来',
  read: '阅读',
  draft: '创作',
};
export type Entry = {
  id: string;
  kind: keyof typeof entryLabels;
  body: string;
  date: string;
  parent?: string;
  quote?: string;
  source?: string;
  url?: string;
  bookId?: string;
  offset?: number;
};
export type Volume = {
  id: string;
  title: string;
  size: number;
  at: number;
  added: string;
  last: string;
  native?: boolean;
  format?: string;
  text?: string;
};
export type Journal = { entries: Entry[]; books: Volume[] };
export type Creation = Pick<Entry, 'kind' | 'body' | 'parent' | 'quote' | 'source' | 'url'>;
export function validLink(value: string) {
  try {
    const url = new URL(value);
    return (
      value.length <= 2048 && ['http:', 'https:'].includes(url.protocol) && !url.password && !url.username
    );
  } catch {
    return false;
  }
}

export function planDay(books: Volume[], budget: number, speed: number, review: boolean) {
  const available = books.filter((b) => b.at < b.size);
  const started = available.filter((b) => b.at > 0).sort((a, b) => b.last.localeCompare(a.last));
  const waiting = available.filter((b) => !b.at).sort((a, b) => a.added.localeCompare(b.added));
  const queue = started.length ? [started[0], ...waiting, ...started.slice(1)] : waiting;
  const plan: { volume: Volume; minutes: number; limit: number }[] = [];
  let left = budget - (review && budget > 3 ? 1 : 0);
  for (const volume of queue) {
    if (!left || plan.length === 3) break;
    const max = plan.length === 0 && queue.length > 1 && left > 3 ? Math.ceil((left * 2) / 3) : left;
    const minutes = Math.min(max, Math.ceil((volume.size - volume.at) / speed));
    plan.push({ volume, minutes, limit: minutes * speed });
    left -= minutes;
  }
  if (left && plan.length) {
    const part = plan.find((p) => p.volume.size - p.volume.at > p.limit);
    if (part) {
      part.minutes += Math.min(left, Math.ceil((part.volume.size - part.volume.at - part.limit) / speed));
      part.limit = part.minutes * speed;
    }
  }
  return plan;
}

export function pageEnd(text: string, start: number, count: number) {
  const end = Math.min(text.length, start + Math.max(1, count));
  if (end === text.length) return end;
  const floor = start + Math.floor((end - start) * 0.67);
  for (const breakAt of [/\n/, /[。！？.!?；]/]) {
    for (let i = end - 1; i >= floor; i--) if (breakAt.test(text[i])) return i + 1;
  }
  return /[\ud800-\udbff]/.test(text[end - 1]) ? end + 1 : end;
}

export function issue(entries: Entry[], month: string) {
  return entries.filter((e) => dayKey(e.date).startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
}
export function journalText(rows: Entry[], title: string) {
  const pages = new Map(rows.map((e, i) => [e.id, i + 1]));
  return [
    '# ' + title,
    ...rows.map((e, i) =>
      [
        '## ' + (i + 1) + '. ' + dayKey(e.date) + ' · ' + entryLabels[e.kind],
        e.parent && pages.has(e.parent) && '回应第 ' + pages.get(e.parent) + ' 条记录',
        e.source,
        e.quote && '> ' + e.quote.replaceAll('\n', '\n> '),
        e.body,
        e.url,
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
  ].join('\n\n');
}
export function validateCreation(input: unknown): Creation | null {
  if (!input || typeof input !== 'object') return null;
  const { kind, body, quote, source, url, parent } = input as Record<string, unknown>;
  if (typeof body !== 'string' || body.includes('\0') || body.length > 6000) return null;
  const value = body.trim();
  if (
    kind === 'quote' &&
    typeof quote === 'string' &&
    quote.trim() &&
    quote.length <= 6000 &&
    typeof source === 'string' &&
    source.trim() &&
    source.length <= 120 &&
    !/[\0]/.test(source + quote)
  )
    return { kind, body: value, quote, source };
  if (!value) return null;
  if (kind === 'note') return { kind, body: value };
  if (kind === 'link' && typeof url === 'string' && validLink(url)) return { kind, body: value, url };
  if (kind === 'reply' && typeof parent === 'string' && /^(h-)?[\w-]{1,100}$/.test(parent))
    return { kind, body: value, parent };
  return null;
}
