export type MatchStatus =
  | 'unchanged'
  | 'moved'
  | 'context_changed'
  | 'changed'
  | 'ambiguous'
  | 'unlocated'
  | 'baseline_missing';
export const MATCH_LABELS: Record<MatchStatus, string> = {
  unchanged: '原文一致',
  moved: '位置移动',
  context_changed: '上下文变化',
  changed: '原文变化',
  ambiguous: '多处可能匹配',
  unlocated: '新版未定位',
  baseline_missing: '旧版未定位',
};
export interface ReferenceComparison {
  status: MatchStatus;
  quote: string;
  before: string;
  after: string | null;
  beforeContext: string;
  afterContext: string | null;
  candidateQuote: string | null;
  fromParagraph: number | null;
  toParagraph: number | null;
}
const normalized = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();
const grams = (text: string) => {
  const s = normalized(text).toLowerCase();
  const set = new Set<string>();
  for (let i = 0; i < Math.max(1, s.length - 2); i++) set.add(s.slice(i, i + 3));
  return set;
};
export function createDocumentIndex(text: string) {
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n+/).map(normalized).filter(Boolean);
  const offsets: number[] = [];
  let length = 0;
  const inverted = new Map<string, number[]>();
  paragraphs.forEach((paragraph, i) => {
    offsets.push(length);
    length += paragraph.length + 1;
    for (const gram of grams(paragraph)) {
      const ids = inverted.get(gram) ?? [];
      ids.push(i);
      inverted.set(gram, ids);
    }
  });
  return { paragraphs, offsets, flat: paragraphs.join(' '), inverted };
}
type DocumentIndex = ReturnType<typeof createDocumentIndex>;
function locations(index: DocumentIndex, quote: string) {
  const matches: { start: number; end: number; offset: number }[] = [];
  if (!quote) return matches;
  let offset = index.flat.indexOf(quote);
  while (offset >= 0 && matches.length < 20) {
    let start = 0;
    while (start + 1 < index.offsets.length && index.offsets[start + 1] <= offset) start++;
    let end = start;
    while (end + 1 < index.offsets.length && index.offsets[end + 1] < offset + quote.length) end++;
    matches.push({ start, end, offset });
    offset = index.flat.indexOf(quote, offset + 1);
  }
  return matches;
}
const excerpt = (index: DocumentIndex, start: number, end: number) =>
  index.paragraphs.slice(start, end + 1).join('\n');
const context = (index: DocumentIndex, start: number, end: number) =>
  excerpt(index, Math.max(0, start - 1), Math.min(index.paragraphs.length - 1, end + 1));
export function compareReference(
  before: DocumentIndex,
  after: DocumentIndex,
  rawQuote: string,
): ReferenceComparison {
  const quote = normalized(rawQuote),
    oldMatches = locations(before, quote),
    exact = locations(after, quote);
  const result: ReferenceComparison = {
    status: 'baseline_missing',
    quote: rawQuote,
    before: rawQuote,
    after: null,
    beforeContext: '',
    afterContext: null,
    candidateQuote: null,
    fromParagraph: null,
    toParagraph: null,
  };
  if (oldMatches.length !== 1) {
    result.status = oldMatches.length > 1 ? 'ambiguous' : 'baseline_missing';
    return result;
  }
  const old = oldMatches[0];
  result.before = excerpt(before, old.start, old.end);
  result.beforeContext = context(before, old.start, old.end);
  result.fromParagraph = old.start + 1;
  if (exact.length > 1) {
    result.status = 'ambiguous';
    return result;
  }
  if (exact.length === 1) {
    const found = exact[0];
    result.after = excerpt(after, found.start, found.end);
    result.afterContext = context(after, found.start, found.end);
    result.candidateQuote = quote;
    result.toParagraph = found.start + 1;
    result.status =
      result.beforeContext !== result.afterContext
        ? 'context_changed'
        : old.offset !== found.offset
          ? 'moved'
          : 'unchanged';
    return result;
  }
  result.status = 'unlocated';
  if (quote.length < 6) return result;
  // Find a bounded shortlist through shared trigrams, then rank complete paragraphs.
  const oldGrams = grams(result.before),
    votes = new Map<number, number>();
  for (const gram of oldGrams)
    for (const id of after.inverted.get(gram) ?? []) votes.set(id, (votes.get(id) ?? 0) + 1);
  const starts = [...votes]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([id]) => id);
  const span = Math.min(6, old.end - old.start + 1),
    candidates = new Map<string, { start: number; end: number; text: string; score: number }>();
  for (const near of starts)
    for (let shift = 0; shift < span; shift++)
      for (const size of new Set([span, Math.max(1, span - 1), Math.min(6, span + 1)])) {
        const start = Math.max(0, near - shift),
          end = Math.min(after.paragraphs.length - 1, start + size - 1),
          key = `${start}:${end}`;
        if (candidates.has(key)) continue;
        const text = excerpt(after, start, end),
          candidateGrams = grams(text);
        let common = 0;
        for (const gram of oldGrams) if (candidateGrams.has(gram)) common++;
        candidates.set(key, {
          start,
          end,
          text,
          score: (2 * common) / (oldGrams.size + candidateGrams.size),
        });
      }
  const ranked = [...candidates.values()].sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if (!best || best.score < 0.55) return result;
  // Overlapping windows are the same candidate; non-overlapping close scores are ambiguous.
  const competitor = ranked.find((c) => c.end < best.start || c.start > best.end);
  if (competitor && best.score - competitor.score < 0.12) {
    result.status = 'ambiguous';
    return result;
  }
  result.status = 'changed';
  result.after = best.text;
  result.afterContext = context(after, best.start, best.end);
  result.toParagraph = best.start + 1;
  // Adoption tracks the displayed paragraph, never an invented rewrite of the old quotation.
  if (locations(after, normalized(best.text)).length === 1) result.candidateQuote = normalized(best.text);
  return result;
}
export function findLinkedHighlights(content: string): Set<string> {
  const ids = new Set<string>();
  let doc: unknown;
  try {
    doc = JSON.parse(content);
  } catch {
    return ids;
  }
  const stack: unknown[] = [doc];
  let visited = 0;
  while (stack.length && visited++ < 100000) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    const value = node as Record<string, unknown>;
    if (value.type === 'link' && value.attrs && typeof value.attrs === 'object') {
      const href = (value.attrs as Record<string, unknown>).href;
      if (typeof href === 'string') {
        const match = href.match(/^\/library\/notes\/([a-zA-Z0-9_-]{1,100})$/);
        if (match) ids.add(match[1]);
      }
    }
    for (const child of Object.values(value))
      if (Array.isArray(child)) stack.push(...child);
      else if (child && typeof child === 'object') stack.push(child);
  }
  return ids;
}
export function diffSpans(before: string, after: string, wholeNumbers = false) {
  let start = 0;
  while (start < Math.min(before.length, after.length) && before[start] === after[start]) start++;
  let suffix = 0;
  while (
    suffix < Math.min(before.length - start, after.length - start) &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  )
    suffix++;
  if (wholeNumbers && before !== after) {
    const digit = (s: string | undefined) => !!s && /[0-9]/.test(s);
    while (start > 0 && digit(before[start - 1]) && (digit(before[start]) || digit(after[start]))) start--;
    while (
      suffix > 0 &&
      digit(before[before.length - suffix]) &&
      (digit(before[before.length - suffix - 1]) || digit(after[after.length - suffix - 1]))
    )
      suffix--;
  }
  const spans = (text: string) =>
    [
      { text: text.slice(0, start), changed: false },
      { text: text.slice(start, text.length - suffix), changed: true },
      { text: suffix ? text.slice(-suffix) : '', changed: false },
    ].filter((s) => s.text);
  return { before: spans(before), after: spans(after) };
}
