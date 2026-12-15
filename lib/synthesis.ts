import type { JSONContent } from '@tiptap/core';
export class SynthesisSourceError extends Error {}

export const EVIDENCE_ROLES = { support: '支持', challenge: '反例', question: '待验证' } as const;
export type EvidenceRole = keyof typeof EVIDENCE_ROLES;
export interface SynthesisInput {
  question: string;
  conclusion: string;
  sources: { id: string; role: EvidenceRole }[];
}
export interface SynthesisSource {
  id: string;
  userId: string;
  text: string;
  note: string | null;
  book: { title: string };
}

export function parseSynthesisInput(value: unknown): SynthesisInput {
  if (!value || typeof value !== 'object') throw new Error('无效的观点内容');
  const data = value as Record<string, unknown>;
  if (typeof data.question !== 'string' || !data.question.trim() || data.question.trim().length > 120)
    throw new Error('问题需为 1–120 字');
  if (typeof data.conclusion !== 'string' || data.conclusion.length > 10000)
    throw new Error('判断不能超过 10000 字');
  if (!Array.isArray(data.sources) || !data.sources.length || data.sources.length > 24)
    throw new Error('请选择 1–24 条笔记');
  const seen = new Set<string>();
  const sources = data.sources.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('无效的笔记');
    const { id, role } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id) || seen.has(id))
      throw new Error('笔记无效或重复');
    if (typeof role !== 'string' || !Object.hasOwn(EVIDENCE_ROLES, role)) throw new Error('无效的分组');
    seen.add(id);
    return { id, role: role as EvidenceRole };
  });
  return { question: data.question.trim(), conclusion: data.conclusion.trim(), sources };
}

const textNodes = (text: string): JSONContent[] =>
  text
    .split(/\r?\n/)
    .flatMap((line, index) => [
      ...(index ? [{ type: 'hardBreak' }] : []),
      ...(line ? [{ type: 'text', text: line }] : []),
    ]);
const paragraph = (text: string): JSONContent => ({ type: 'paragraph', content: textNodes(text) });
const heading = (text: string): JSONContent => ({
  type: 'heading',
  attrs: { level: 2 },
  content: [{ type: 'text', text }],
});

export function citationNodes(source: Pick<SynthesisSource, 'id' | 'text' | 'book'>): JSONContent[] {
  return [
    { type: 'blockquote', content: [paragraph(source.text)] },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: `${source.book.title} · 回看笔记`,
          marks: [
            {
              type: 'link',
              attrs: {
                href: `/library/notes/${encodeURIComponent(source.id)}`,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
            },
          ],
        },
      ],
    },
  ];
}

export function buildSynthesisDraft(input: SynthesisInput, records: SynthesisSource[], userId: string) {
  const owned = new Map(
    records.filter((source) => source.userId === userId).map((source) => [source.id, source]),
  );
  if (input.sources.some((source) => !owned.has(source.id)))
    throw new SynthesisSourceError('部分笔记已删除或不可访问，请重新选择');
  const content: JSONContent[] = [heading('我的判断'), paragraph(input.conclusion)];
  for (const [role, label] of Object.entries(EVIDENCE_ROLES)) {
    const entries = input.sources.filter((source) => source.role === role);
    if (!entries.length) continue;
    content.push(heading(label));
    for (const { id } of entries) {
      const source = owned.get(id)!;
      content.push(...citationNodes(source));
      if (source.note) content.push(paragraph(source.note));
    }
  }
  // The existing editor accepts serialized Tiptap JSON, not HTML.
  // Quoted markup stays in text nodes and cannot become executable content.
  return {
    title: input.question,
    published: false as const,
    content: JSON.stringify({ type: 'doc', content }),
  };
}

// A single note is already a starting paragraph. Keep the reader's words
// separate from the citation so the editor can link back to the original.
export function buildNoteDraft(source: SynthesisSource) {
  return {
    title: '读《' + Array.from(source.book.title).slice(0, 50).join('') + '》',
    published: false,
    content: JSON.stringify({
      type: 'doc', content: [paragraph(source.note ?? ''), ...citationNodes(source)],
    }),
  };
}
