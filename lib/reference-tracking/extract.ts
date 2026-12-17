import { inflateRawSync } from 'node:zlib';
import { posix } from 'node:path';
export const MAX_FILE_BYTES=8*1024*1024;
export const MAX_TEXT_CHARS=500000;
export class ReferenceError extends Error { constructor(message:string,public status=400){super(message);} }
const decode=(buffer:Buffer)=>new TextDecoder('utf-8',{fatal:true}).decode(buffer);
export function htmlToText(html:string):string {
 const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…'};
 return html.replace(/<!--[^]*?-->/g,'').replace(/<(script|style|head)\b[^>]*>[^]*?<\/\1\s*>/gi,'').replace(/<(?:br|hr)\b[^>]*>|<\/(?:p|div|h[1-6]|li|tr|section|article)>/gi,'\n').replace(/<\/?(?:td|th)\b[^>]*>/gi,' ').replace(/<[^>]*>/g,'').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(whole,key:string)=>{
   if(key[0]==='#'){const code=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):parseInt(key.slice(1),10);return code>0&&code<=0x10ffff&&!(code>=0xd800&&code<=0xdfff)?String.fromCodePoint(code):whole;}
   return entities[key.toLowerCase()]??whole;
 }).split(/\r?\n/).map(line=>line.replace(/[\t ]+/g,' ').trim()).filter(Boolean).join('\n');
}
export function validateExtractedText(text:string):string {
 const clean=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!clean || clean.includes('\0'))throw new ReferenceError('未找到有效文字，请使用包含正文的文件');
 if(clean.length>MAX_TEXT_CHARS)throw new ReferenceError('资料文字超过 50 万字，请按章节导入');
 if(clean.split('\n').some(p=>p.length>12000))throw new ReferenceError('单段文字过长，请按段落分行后导入');
 if(clean.split('\n').length>15000)throw new ReferenceError('段落过多，请按章节导入');
 return clean;
}
// The reader and reference tracker share the same bounded ZIP and spine parser.
// Only the reader needs artwork and local stylesheets.
export function readEpub(buffer:Buffer, withLayout=false) {
 if(buffer.length>MAX_FILE_BYTES)throw new ReferenceError('文件不能超过 8 MB',413);
 const entries=new Map<string,Buffer>();let end=-1;
 for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--)if(buffer.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0)throw new ReferenceError('无效的 EPUB 文件');
 const count=buffer.readUInt16LE(end+10);let offset=buffer.readUInt32LE(end+16),expanded=0;
 if(count>2000)throw new ReferenceError('EPUB 内部文件过多');
 for(let i=0;i<count;i++){
  if(offset+46>buffer.length||buffer.readUInt32LE(offset)!==0x02014b50)throw new ReferenceError('EPUB 文件结构不完整');
  const method=buffer.readUInt16LE(offset+10),compressed=buffer.readUInt32LE(offset+20),size=buffer.readUInt32LE(offset+24),nameLength=buffer.readUInt16LE(offset+28),extra=buffer.readUInt16LE(offset+30),comment=buffer.readUInt16LE(offset+32),local=buffer.readUInt32LE(offset+42);
  const next=offset+46+nameLength+extra+comment;if(next>buffer.length)throw new ReferenceError('EPUB 文件结构不完整');
  const name=decode(buffer.subarray(offset+46,offset+46+nameLength));
  const asset=withLayout && /\.(css|jpe?g|png|gif|webp)$/i.test(name);
  if(asset||/\.(xml|opf|xhtml|html|htm)$/i.test(name)){
   const maxEntry=asset?MAX_FILE_BYTES:2*1024*1024;
   const maxTotal=withLayout?2*MAX_FILE_BYTES:MAX_FILE_BYTES;
   if(size>maxEntry||expanded+size>maxTotal||local+30>buffer.length||buffer.readUInt32LE(local)!==0x04034b50)throw new ReferenceError('EPUB 解压内容超过限制或已损坏');
   if(buffer.readUInt16LE(offset+8)&1)throw new ReferenceError('不支持加密 EPUB');
   const start=local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
   if(start+compressed>buffer.length)throw new ReferenceError('EPUB 文件结构不完整');
   const data=buffer.subarray(start,start+compressed);
   const raw=method===0?data:method===8?inflateRawSync(data,{maxOutputLength:Math.max(1,size)}):null;
   if(!raw||raw.length!==size)throw new ReferenceError('不支持此 EPUB 压缩格式');
   expanded+=raw.length;
   if(entries.has(name))throw new ReferenceError('EPUB 存在重复文件');entries.set(name,raw);
  }
  offset=next;
 }
 const get=(name:string)=>{const data=entries.get(name);if(!data)throw new ReferenceError('EPUB 缺少正文或目录');return decode(data);};
 const attr=(tag:string,name:string)=>tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`,'i'))?.[1];
 const opfPath=attr(get('META-INF/container.xml'),'full-path');if(!opfPath)throw new ReferenceError('EPUB 缺少目录');
 const opf=get(opfPath),manifest=new Map<string,string>();
 for(const tag of opf.match(/<item\b[^>]*>/gi)??[]){const id=attr(tag,'id'),href=attr(tag,'href');if(id&&href)manifest.set(id,href);}
 const sections:{path:string;html:string}[]=[];
 let bytes=0;
 for(const tag of opf.match(/<itemref\b[^>]*>/gi)??[]){if(attr(tag,'linear')==='no')continue;const href=manifest.get(attr(tag,'idref')??'');if(!href)throw new ReferenceError('EPUB 阅读顺序不完整');
  const path=posix.normalize(posix.join(posix.dirname(opfPath),decodeURIComponent(href.split('#')[0])));
  if(path.startsWith('../')||path.startsWith('/'))throw new ReferenceError('EPUB 路径无效');
  bytes+=entries.get(path)?.length??0;
  if(bytes>MAX_FILE_BYTES||sections.length>=2000)throw new ReferenceError('EPUB 正文超过限制');
  sections.push({path,html:get(path)});
 }
 return {entries,sections};
}
function epubText(buffer:Buffer):string {
 return readEpub(buffer).sections.map(section=>htmlToText(section.html)).join('\n');
}
export function extractReferenceText(fileName:string,buffer:Buffer):{text:string;format:string} {
 if(buffer.length>MAX_FILE_BYTES)throw new ReferenceError('文件不能超过 8 MB');
 const format=fileName.split('.').pop()?.toLowerCase()??'';
 if(!['txt','md','markdown','html','htm','epub'].includes(format))throw new ReferenceError('支持 TXT、Markdown、HTML 和文字版 EPUB；暂不支持 PDF/OCR');
 try {const text=format==='epub'?epubText(buffer):['html','htm'].includes(format)?htmlToText(decode(buffer)):decode(buffer);return {text:validateExtractedText(text),format};}
 catch(error){if(error instanceof ReferenceError)throw error;throw new ReferenceError('无法读取文件，请检查格式；文本文件请使用 UTF-8 编码');}
}
