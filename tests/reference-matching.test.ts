import test from 'node:test';
import assert from 'node:assert/strict';
import { compareReference, createDocumentIndex, findLinkedHighlights, diffSpans } from '../lib/reference-tracking/matching';
const compare=(oldText:string,newText:string,quote:string)=>compareReference(createDocumentIndex(oldText),createDocumentIndex(newText),quote);
test('unchanged quote vs moved paragraph does not report a content change',()=>{
  assert.equal(compare('默认超时为30秒。','默认超时为30秒。','默认超时为30秒。').status,'unchanged');
  assert.equal(compare('前言\n默认超时为30秒。\n结束','新增说明\n前言\n默认超时为30秒。\n结束','默认超时为30秒。').status,'moved');
});
test('numeric and negation changes remain material changes',()=>{
  const result=compare('默认超时为30秒，请勿重复请求。','默认超时为10秒，请勿重复请求。','默认超时为30秒');
  assert.equal(result.status,'changed'); assert.equal(result.after,'默认超时为10秒，请勿重复请求。');
  assert.equal(compare('生产环境允许使用此接口。','生产环境不允许使用此接口。','生产环境允许使用此接口。').status,'changed');
});
test('unchanged quotation with altered surrounding qualification requires review',()=>{
  assert.equal(compare('默认超时为30秒。所有环境适用。','默认超时为30秒。仅测试环境适用。','默认超时为30秒。').status,'context_changed');
});
test('duplicate passages, missing source and unrelated revisions cannot be accepted as matches',()=>{
  assert.equal(compare('默认超时为30秒。','默认超时为30秒。\n默认超时为30秒。','默认超时为30秒。').status,'ambiguous');
  assert.equal(compare('只有前言','默认超时为10秒。','默认超时为30秒。').status,'baseline_missing');
  assert.equal(compare('默认超时为30秒。','春天花开，远方的山脉。','默认超时为30秒。').status,'unlocated');
});
test('whitespace and HTML-looking text are preserved safely in diff output',()=>{
  const spans=diffSpans('设置为30秒<script>','设置为10秒<script>');
  assert.equal(spans.before.map(s=>s.text).join(''),'设置为30秒<script>');
  assert.equal(spans.after.map(s=>s.text).join(''),'设置为10秒<script>');
  assert.ok(spans.after.some(s=>s.changed && s.text==='1'));
});
test('only explicit local source links count; substring and external lookalikes do not',()=>{
  const content=JSON.stringify({type:'doc',content:[{type:'text',text:'quote',marks:[{type:'link',attrs:{href:'/library/notes/abc'}}]},{type:'text',text:'/library/notes/not-linked'},{type:'text',marks:[{type:'link',attrs:{href:'https://evil.example/library/notes/foreign'}}]}]});
  assert.deepEqual([...findLinkedHighlights(content)],['abc']);
  assert.deepEqual([...findLinkedHighlights('not JSON')],[]);
});
