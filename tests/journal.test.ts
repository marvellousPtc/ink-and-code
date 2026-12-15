import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dayKey,
  planDay,
  pageEnd,
  issue,
  journalText,
  validLink,
  type Entry,
  type Volume,
} from '../lib/journal';
const item = (id: string, size: number, at = 0): Volume => ({
  id,
  title: id,
  size,
  at,
  added: '2026-01-01',
  last: at ? '2026-10-01' : '',
});
test('continues reading first, reserves a review and uses only available minutes', () => {
  const plan = planDay(
    [item('done', 220, 220), item('short', 600), item('current', 4000, 250)],
    10,
    200,
    true,
  );
  assert.deepEqual(
    plan.map((x) => [x.volume.id, x.minutes]),
    [
      ['current', 6],
      ['short', 3],
    ],
  );
  assert.equal(planDay([item('done', 300, 300)], 3, 220, false).length, 0);
  assert.equal(planDay([item('large', 10000)], 30, 240, false)[0].minutes, 30);
});
test('page boundaries respect paragraphs, unicode and end of book', () => {
  const text = '字'.repeat(195) + '。\n' + '🌟'.repeat(300);
  assert.equal(pageEnd(text, 0, 220), 197);
  let i = 0;
  while (i < text.length) {
    const j = pageEnd(text, i, 101);
    assert(j > i && j <= text.length);
    assert(!/[\ud800-\udbff]$/.test(text.slice(i, j)));
    i = j;
  }
});
test('Shanghai months include later answers to past entries, external links only use http(s)', () => {
  const root: Entry = { id: 'a', kind: 'note', body: '旧想法', date: '2026-02-27T21:00:00.000Z' };
  const answer: Entry = {
    id: 'b',
    kind: 'reply',
    body: '新回答',
    date: '2026-02-28T16:00:00.000Z',
    parent: 'a',
  };
  assert.equal(dayKey(answer.date), '2026-03-01');
  assert.deepEqual(
    issue([root, answer], '2026-03').map((e) => e.id),
    ['b'],
  );
  assert.equal(validLink('javascript:alert(1)'), false);
  assert.equal(validLink('https://user:pass@example.com'), false);
  assert.equal(validLink('https://example.com'), true);
});
test('Markdown keeps reply references within the selected records only', () => {
  const note: Entry = { id: 'private', kind: 'note', body: '只给自己', date: '2026-11-01' };
  const answer: Entry = {
    id: 'reply',
    parent: note.id,
    kind: 'reply',
    body: '后来的记录',
    date: '2026-12-01',
  };
  assert.match(journalText([note, answer], '全部记录'), /回应第 1 条记录/);
  const printed = journalText([answer], '本月');
  assert.match(printed, /后来的记录/);
  assert.doesNotMatch(printed, /只给自己|回应第|private/);
});
