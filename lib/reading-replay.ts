import type { SynthesisInput, EvidenceRole } from './synthesis';

export const stances = { agree: '认同', unsure: '有保留', disagree: '不认同' } as const;
export type Stance = keyof typeof stances;
export type Judgment = { id: string; createdAt: string; stance: Stance; reason: string };
export type ReplayCard = {
  id: string;
  quote: string;
  title: string;
  note: string | null;
  highlighted: string;
  history: Judgment[];
};
export type ReplayInput = {
  highlightId: string;
  stance: Stance;
  reason: string;
  requestId: string;
};

export function parseReplay(value: unknown): ReplayInput {
  if (!value || typeof value !== 'object') throw new Error('请重新提交判断');
  const { highlightId, stance, reason, requestId } = value as Record<string, unknown>;
  if (typeof highlightId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(highlightId))
    throw new Error('无效的划线');
  if (typeof stance !== 'string' || !Object.hasOwn(stances, stance)) throw new Error('请选择你的立场');
  if (typeof reason !== 'string' || reason.length > 500) throw new Error('想法不能超过 500 字');
  if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(requestId))
    throw new Error('无效的保存标识');
  return { highlightId, stance: stance as Stance, reason: reason.trim(), requestId };
}

export function formatJudgment(entry: Judgment) {
  return stances[entry.stance] + (entry.reason ? ' · ' + entry.reason : '');
}

export function replayDraft(card: ReplayCard, latest: Judgment): SynthesisInput {
  const roles: Record<Stance, EvidenceRole> = { agree: 'support', unsure: 'question', disagree: 'challenge' };
  const before = card.history[0];
  const date = (value: string) => new Date(value).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' });
  const lines = [
    ...(before ? ['上次的判断（' + date(before.createdAt) + '）', formatJudgment(before), ''] : []),
    '这一次（' + date(latest.createdAt) + '）',
    formatJudgment(latest),
  ];
  return {
    question: '重读《' + Array.from(card.title).slice(0, 50).join('') + '》',
    conclusion: lines.join('\n'),
    sources: [{ id: card.id, role: roles[latest.stance] }],
  };
}
