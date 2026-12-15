import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSynthesisInput, buildSynthesisDraft } from '../lib/synthesis';

const input = { question: '阅读是否等于理解？', conclusion: '需要主动表达。', sources: [{ id: 'h1', role: 'support' }, { id: 'h2', role: 'challenge' }] };
const sources = [
  { id: 'h2', userId: 'u1', text: '记忆也有价值。', note: null, book: { title: '第二本书' } },
  { id: 'h1', userId: 'u1', text: '表达帮助理解。', note: '自己的判断', book: { title: '第一本书' } },
];
test('rejects malformed input and ambiguous or oversized selections', () => {
  for (const value of [null, {}, {...input, question: ' '}, {...input, question: 'a'.repeat(121)}, {...input, conclusion: 'a'.repeat(10001)}, {...input, sources: []}, {...input, sources: [{id:'h1',role:'unknown'}]}, {...input, sources: [input.sources[0], input.sources[0]]}, {...input,sources: Array.from({length:25},(_,i)=>({id:`h${i}`,role:'support'}))}]) {
    assert.throws(() => parseSynthesisInput(value));
  }
});
test('refuses missing or foreign highlights instead of silently omitting sources', () => {
  const parsed = parseSynthesisInput(input);
  assert.throws(() => buildSynthesisDraft(parsed, sources.slice(0,1), 'u1'));
  assert.throws(() => buildSynthesisDraft(parsed, sources, 'u2'));
});
test('creates an editor-compatible unpublished draft with grouped evidence and source links', () => {
  const draft = buildSynthesisDraft(parseSynthesisInput(input), sources, 'u1');
  assert.equal(draft.published, false);
  assert.equal(draft.title, '阅读是否等于理解？');
  const doc = JSON.parse(draft.content);
  assert.equal(doc.type, 'doc');
  assert.equal(doc.content[0].type, 'heading');
  assert.equal(doc.content[1].content[0].text, '需要主动表达。');
  assert.equal(doc.content[2].content[0].text, '支持');
  assert.equal(doc.content[3].content[0].content[0].text, '表达帮助理解。');
  assert.equal(doc.content[4].content[0].marks[0].attrs.href, '/library/notes/h1');
  assert.equal(doc.content[5].content[0].text, '自己的判断');
  assert.equal(doc.content[6].content[0].text, '反例');
  assert.equal(doc.content[7].content[0].content[0].text, '记忆也有价值。');
});
test('keeps hostile markup as literal editor text and preserves line breaks', () => {
  const draft = buildSynthesisDraft(parseSynthesisInput({...input, conclusion: '<img src=x onerror=alert(1)>\nnext'}), sources.map(s=>({...s,text:'<script>bad()</script>',book:{title:'" & <title>'}})), 'u1');
  const doc = JSON.parse(draft.content);
  assert.deepEqual(doc.content[1].content, [{type:'text',text:'<img src=x onerror=alert(1)>'},{type:'hardBreak'},{type:'text',text:'next'}]);
  assert.equal(doc.content[3].content[0].content[0].text, '<script>bad()</script>');
  assert.equal(doc.content[4].content[0].text, '" & <title> · 回看笔记');
  assert.doesNotMatch(draft.content, /"type":"(?:image|script|html)"/);
});
