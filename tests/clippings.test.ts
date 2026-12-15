import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSource,parseDesk, exportDesk,checkRevision, revisedDesk,initialDesk,usedSources, type Desk } from '../lib/clippings';

test('import preserves paragraph numbers and exact positions, including similar passages and emoji',()=>{
 const source=makeSource('散记','  第一行。  再读！\r\n\r\n 🌿  同一句。 同一句。');
 assert.deepEqual(source.lines.map(l=>[l.text,l.paragraph]),[['第一行。',1],['再读！',1],['🌿 同一句。',2],['同一句。',2]]);
 for(const l of source.lines)assert.equal(source.body.slice(l.offset,l.offset+l.text.length),l.text);
 assert.throws(()=>makeSource('题','   '));assert.throws(()=>makeSource('标题','字'.repeat(12001)));
});
test('cross-source draft preserves quote order and excludes unused material from the account payload',()=>{
 const d:Desk={...initialDesk,active:2,sources:[...initialDesk.sources,makeSource('随记','甲。\n乙。')],clips:[{source:2,line:1,note:'我的结论'},...initialDesk.clips]};
 const minimal=usedSources(d);
 assert.equal(minimal.sources.length,2);
 assert.equal(minimal.sources[minimal.clips[0].source].title,'随记');
 assert.match(exportDesk(d),/乙。[^]*随记[^]*第 2 段[^]*我的结论[^]*注意力的边界/);
 assert.equal(exportDesk(minimal),exportDesk(d));
 assert.equal(parseDesk({...d,clips:[d.clips[0],d.clips[0]]}),null);
 assert.equal(parseDesk({...d,clips:[{...d.clips[0],line:19}]}),null);
 assert.equal(parseDesk({...d,clips:[]},true),null);
 assert.equal(parseDesk({...d,active:-1}),null);
});
test('matching changes only the intended draft references and preserves the note; no guessed replacement on ambiguity',()=>{
 const d:Desk={...initialDesk,sources:[makeSource('计划','每周六上午九点到书店集合。\n请记得带书。')],clips:[{source:0,line:0,note:'一起去'}]};
 const next=makeSource('计划','每周六上午十点到书店集合。\n请记得带书。');
 assert.equal(checkRevision(d,next)[0].status,'changed');
 const result=revisedDesk(d,next);
 assert.ok(result);
 assert.match(exportDesk(result),/十点[^]*一起去/);
 assert.match(exportDesk(d),/九点/);
 assert.equal(revisedDesk(d,makeSource('计划','完全不相关。')),null);
 assert.equal(revisedDesk(d,makeSource('计划',d.sources[0].body+'\n'+d.sources[0].body)),null);
});
