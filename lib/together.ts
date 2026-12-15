// The index is the stored bit position. Append new plans, never reorder them.
export const plans = [
  { name: '打个电话', invite: '这周找个晚上打个电话吧？想听听你最近过得怎么样。' },
  { name: '约顿饭', invite: '好久没坐下来一起吃饭了。这周哪天有空？你挑地方，我来订。' },
  { name: '逛书店', invite: '周末一起逛书店吗？我们给对方挑一本书吧。' },
  { name: '喝咖啡', invite: '这周找个下午喝杯咖啡吧？我们慢慢聊。' },
  { name: '散散步', invite: '哪天晚饭后一起散散步吧？边走边聊，走到哪儿算哪儿。' },
  { name: '看电影', invite: '最近有想看的电影吗？我们挑一部，周末一起看吧。' },
  { name: '看日落', invite: '下一个晴天，一起去看日落吧？我带点喝的。' },
  { name: '去爬山', invite: '周末一起去爬山吗？找条轻松的路线，慢慢走。' },
  { name: '去旅行', invite: '找个周末一起出去玩两天吧？我们一人提一个想去的地方。' },
  { name: '打游戏', invite: '这两天哪晚有空？一起打两局游戏，顺便聊聊天。' },
  { name: '互相荐歌', invite: '来交换一首最近单曲循环的歌吧？我先挑一首给你。' },
  { name: '读同一本书', invite: '我们一起读本书吧？各挑一句喜欢的话，周末交换着看。' },
] as const;
export const lifetime = 48 * 60 * 60 * 1000;
export const ticketPattern = /^[0-9a-f]{64}$/;
export const keyPattern = /^[0-9a-f]{48}$/;

export function sharedWishes(first: number, second: number) {
  return first & second;
}

// Old tabs can still finish a story during the invitation's lifetime.
// Readers using the wish grid never submit or receive a character choice.
export type Answer = { wishes: number; send?: boolean };
type LegacyEnding = 'both' | 'first' | 'second' | 'missed';
export type Outcome = { matches: number; ending?: LegacyEnding };
export function resolveStory(first: Answer, second: Answer): Outcome {
  const matches = sharedWishes(first.wishes, second.wishes);
  if (first.send === undefined || second.send === undefined) return { matches };
  const ending = first.send ? (second.send ? 'both' : 'first') : second.send ? 'second' : 'missed';
  return { ending, matches };
}

export type TogetherRequest =
  | ({ op: 'create'; key: string } & Answer)
  | { op: 'status'; ticket: string; key?: string }
  | ({ op: 'submit'; ticket: string; key: string } & Answer)
  | { op: 'cancel'; ticket: string; key: string };
export type TogetherResult =
  | { state: 'unavailable' | 'used' | 'cancelled' }
  | { state: 'open' | 'waiting'; ticket: string; expires: number }
  | ({ state: 'finished'; ticket: string; expires: number } & Outcome);

export function parseTogetherRequest(input: unknown): TogetherRequest | null {
  if (!input || typeof input !== 'object') return null;
  const { op, key, ticket, send, wishes } = input as Record<string, unknown>;
  const validTicket = typeof ticket === 'string' && ticketPattern.test(ticket);
  if (op === 'status' && validTicket && key === undefined) return { op, ticket };
  if (typeof key !== 'string' || !keyPattern.test(key)) return null;
  if ((op === 'status' || op === 'cancel') && validTicket) return { op, key, ticket };
  if (send !== undefined && typeof send !== 'boolean') return null;
  const legacy = send !== undefined;
  if (
    typeof wishes !== 'number' ||
    !Number.isInteger(wishes) ||
    wishes < (legacy ? 0 : 1) ||
    wishes >= 2 ** (legacy ? 3 : plans.length)
  )
    return null;
  const answer = legacy ? { send, wishes } : { wishes };
  if (op === 'create') return { op, key, ...answer };
  if (op === 'submit' && validTicket) return { op, key, ticket, ...answer };
  return null;
}
