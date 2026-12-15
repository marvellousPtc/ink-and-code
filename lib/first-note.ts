import { stories } from './story';

// Each passage contains the complete text shown in the trial. The story uses
// only its fixed passages, never either reader's answers or invitation data.
export const readings = {
  attention: {
    title: '注意力的边界',
    lines: [
      '我收藏了三百篇文章，却想不起昨天读了什么。',
      '每一次“再看一条”，都在替我决定今晚做什么。',
      '专注，始于决定忽略什么。',
    ],
    revisions: [
      '我读完了三百篇文章，却想不起昨天读了什么。',
      '每一次“再看一条”，都在替我决定这一年做什么。',
      '专注，始于主动决定忽略什么。',
    ],
    prompts: ['最近哪句话，你没收藏却一直记得？', '你想把今晚的时间留给什么？', '今天，你打算忽略什么？'],
    example: '明天早上，把手机留在客厅，先写一页再看消息。',
  },
  story: {
    title: '下次一定',
    lines: [stories[0].paragraphs[0], stories[0].message, stories[1].message],
    revisions: ['一个月前，我们说好有空就见。', '这周六，刚好空了一个下午。', '这次，换我去接你吧。'],
    prompts: ['你和谁说过“下次一定”？', '如果空出一整天，你想和谁一起过？', '你想主动去找谁？'],
    example: '我总说等有空再约。这个周六，我想留给好久不见的朋友。',
  },
};

export type Reading = keyof typeof readings;
export type FirstNote = { reading: Reading; line: number; thought: string };
export type NoteRef = { id: string; bookId: string };

export function parseFirstNote(raw: unknown): FirstNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const { reading, line, thought } = raw as Record<string, unknown>;
  if (reading !== 'attention' && reading !== 'story') return null;
  if (
    typeof line !== 'number' ||
    !Number.isInteger(line) ||
    line < 0 ||
    line >= readings[reading].lines.length
  )
    return null;
  if (typeof thought !== 'string' || !thought.trim() || thought.length > 500 || thought.includes('\0'))
    return null;
  return { reading, line, thought: thought.trim() };
}

export function noteText(note: FirstNote) {
  const { title, lines } = readings[note.reading];
  return note.thought + '\n\n「' + lines[note.line] + '」\n——《' + title + '》';
}
