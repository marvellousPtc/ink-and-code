import { readings } from './first-note';
import { compareReference, createDocumentIndex } from './reference-tracking/matching';

export type Source = {
  title: string;
  body: string;
  lines: { text: string; offset: number; paragraph: number }[];
};
export type Clip = { source: number; line: number; note: string };
export type Desk = { title: string; sources: Source[]; active: number; clips: Clip[] };
export const limits = { sources: 6, body: 12000, clips: 16, note: 1000 };
const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const valid = (x: unknown, max:number): x is string =>
  typeof x==='string' && x.length<=max && !x.includes('\0');
const inRange = (x:unknown,n:number):x is number=>typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<n;

// Match the reader's whitespace normalization. Offsets are UTF-16 indices in
// the original paragraphs, independent of which sentences are selected.
export function makeSource(title:string, raw:string):Source {
  if(!valid(title,100)||!title.trim()||/[\r\n]/.test(title))throw new Error('请填写 1–100 字的资料标题');
  if(!valid(raw,limits.body)||!raw.trim())throw new Error('请粘贴 1–12000 字的正文');
  const paragraphs=raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(p=>p.replace(/[\t ]+/g,' ').trim()).filter(Boolean);
  const lines:Source['lines']=[];
  let offset=0;
  paragraphs.forEach((p,i)=>{
    const breaks=/[。！？!?；]+[”’」』）》】"']*|\.+(?=\s|$)|$/gu;
    let start=0;
    for(const m of p.matchAll(breaks)){
      const end=m.index+m[0].length;
      const part=p.slice(start,end);
      const text=part.trim();
      if(text.length>1200)throw new Error('单句超过 1200 字，请在长句中换行');
      if(text)lines.push({text,paragraph:i+1,offset:offset+start+part.length-part.trimStart().length});
      start=end;
    }
    offset+=p.length+1;
  });
  if(!lines.length || lines.length>500)throw new Error('请每次导入 1–500 句文字，可按章节分批摘录');
  return {title:title.trim(),body:paragraphs.join('\n'),lines};
}
export const initialDesk:Desk={
  title:'我的阅读手记',
  sources:[readings.attention,readings.story].map(b=>makeSource(b.title,b.lines.join('\n'))),
  active:0,clips:[{source:0,line:2,note:''}],
};

// Both restored drafts and submitted drafts are untrusted. Recompute every
// quote and location from the body instead of accepting derived fields.
export function parseDesk(raw:unknown, forSave=false):Desk|null{
  if(!object(raw)||!valid(raw.title,100)||/[\r\n]/.test(raw.title)||!Array.isArray(raw.sources)||
    raw.sources.length>limits.sources||!inRange(raw.active,raw.sources.length)||
    !Array.isArray(raw.clips)||raw.clips.length>limits.clips||(forSave&&!raw.clips.length))return null;
  const sources:Source[]=[];
  try{
    for(const s of raw.sources){
      if(!object(s)||typeof s.title!=='string'||typeof s.body!=='string')return null;
      sources.push(makeSource(s.title,s.body));
    }
  }catch{return null}
  const clips:Clip[]=[];
  for(const item of raw.clips){
    if(!object(item))return null;
    const {source,line,note}=item;
    if(!inRange(source,sources.length)||!inRange(line,sources[source].lines.length)||!valid(note,limits.note)||
       clips.some(c=>c.source===source&&c.line===line))return null;
    clips.push({source,line,note});
  }
  return {title:raw.title,sources,active:raw.active,clips};
}
export function usedSources(desk:Desk):Desk{
  const ids=[...new Set(desk.clips.map(c=>c.source))];
  return {title:desk.title.trim()||'我的阅读手记',active:0,sources:ids.map(i=>desk.sources[i]),
    clips:desk.clips.map(c=>({...c,source:ids.indexOf(c.source)}))};
}
export function compactDesk(desk:Desk){
  return {...desk,sources:desk.sources.map(({title,body})=>({title,body}))};
}
export function exportDesk(desk:Desk,markdown=false){
  const clean=(s:string)=>markdown?s.replace(/([\\*_[\]<>#~\x60])/g,'\\$1'):s;
  return [(markdown?'# ':'')+clean(desk.title.trim()||'我的阅读手记'),...desk.clips.map(({source,line,note},i)=>{
    const src=desk.sources[source], ref=src.lines[line];
    return [(markdown?'> ':'')+'「'+clean(ref.text)+'」', (markdown?'> ':'')+'〔'+(i+1)+'〕《'+clean(src.title)+'》 · 第 '+ref.paragraph+' 段',note.trim()?'\n'+clean(note.trim()):''].filter(Boolean).join('\n');
  })].join('\n\n');
}
export function checkRevision(desk:Desk,next:Source){
  const index=(s:Source)=>createDocumentIndex(s.lines.map(l=>l.text).join('\n'));
  const old=desk.sources[desk.active], from=index(old), to=index(next);
  return desk.clips.flatMap((clip,i)=>{
    if(clip.source!==desk.active)return [];
    const quote=old.lines[clip.line].text;
    const match=compareReference(from,to,quote);
    const line=(match.toParagraph??0)-1;
    // Never substitute a paragraph spanning multiple sentences for a quote.
    const usable=match.candidateQuote!==null && line>=0 && match.after!==null && !match.after.includes('\n');
    return [{index:i,quote,status:match.status, line:usable?line:null, after:usable?next.lines[line].text:null}];
  });
}
export function revisedDesk(desk:Desk,next:Source):Desk|null{
  const matches=checkRevision(desk,next);
  if(!matches.length||matches.some(m=>m.line===null)||new Set(matches.map(m=>m.line)).size!==matches.length)return null;
  const clips=desk.clips.slice();
  for(const m of matches)clips[m.index]={...clips[m.index],line:m.line!};
  return {...desk,sources:desk.sources.map((s,i)=>i===desk.active?next:s),clips};
}
