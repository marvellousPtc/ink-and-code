import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { extractReferenceText, htmlToText } from '../lib/reference-tracking/extract';
function zip(entries:Record<string,string>,deflate=false){let offset=0;const locals:Buffer[]=[],central:Buffer[]=[];for(const[name,text]of Object.entries(entries)){const n=Buffer.from(name),raw=Buffer.from(text),data=deflate?deflateRawSync(raw):raw;const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(deflate?8:0,8);l.writeUInt32LE(data.length,18);l.writeUInt32LE(raw.length,22);l.writeUInt16LE(n.length,26);locals.push(l,n,data);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(deflate?8:0,10);c.writeUInt32LE(data.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);central.push(c,n);offset+=l.length+n.length+data.length;}const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(entries).length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...locals,cd,end]);}
test('HTML text excludes scripts/styles and preserves paragraphs and decoded text',()=>{
 assert.equal(htmlToText('<style>x</style><script>alert(1)</script><p>A &amp; B</p><p>默认30秒&#x3002;</p>'),'A & B\n默认30秒。');
});
test('plain uploads reject unsupported, invalid UTF8, empty and oversized text',()=>{
 assert.equal(extractReferenceText('a.md',Buffer.from('# 标题\n原文')).text,'# 标题\n原文');
 for(const [name,data] of [['x.pdf',Buffer.from('pdf')],['x.txt',Buffer.from([0xff])],['x.txt',Buffer.from(' ')],['x.txt',Buffer.from('x'.repeat(500001))]] as const)assert.throws(()=>extractReferenceText(name,data));
});
test('EPUB reads spine order without executing markup or fetching resources',()=>{
 const data=zip({'META-INF/container.xml':'<container><rootfile full-path="OEBPS/content.opf"/></container>','OEBPS/content.opf':'<package><manifest><item id="b" href="b.xhtml"/><item id="a" href="a.xhtml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>','OEBPS/b.xhtml':'<p>第二章</p>','OEBPS/a.xhtml':'<p>第一章</p><script>bad()</script>'},true);
 assert.equal(extractReferenceText('book.epub',data).text,'第一章\n第二章');
});
test('corrupt and expansion-heavy EPUB fail closed',()=>{
 assert.throws(()=>extractReferenceText('book.epub',Buffer.from('badzip')));
 const data=zip({'META-INF/container.xml':'x'.repeat(3*1024*1024)},true);
 assert.throws(()=>extractReferenceText('book.epub',data));
});
