import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { JSONContent } from '@tiptap/core';
import { compactDesk, usedSources, type Desk } from './clippings';
import { personalBookData } from './personal-reading';
import { citationNodes } from './synthesis';

const hash = (...parts:string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32);

// The caller supplies a transaction. Replaying an identical save resumes the
// original draft, without undoing subsequent edits in the writing desk.
export async function saveClippings(db:Prisma.TransactionClient,userId:string,input:Desk){
  const desk=usedSources(input);
  const slug='clippings-'+hash(userId,JSON.stringify(compactDesk(desk)));
  const where={userId_slug:{userId,slug}};
  const existing=await db.post.findUnique({where,select:{id:true}});
  if(existing)return existing;
  const books=[];
  for(const {title,body} of desk.sources){
    const id='clipbook_'+hash(userId,title,body);
    books.push(await db.book.upsert({where:{id},create:{id,...personalBookData(userId,title,body)},update:{},select:{id:true,title:true}}));
  }
  const content:JSONContent[]=[];
  for(const {source,line,note} of desk.clips){
    const book=books[source],{text,offset,paragraph}=desk.sources[source].lines[line];
    const id='clip_'+hash(book.id,String(offset),text,note);
    await db.highlight.upsert({where:{id},create:{id,userId,bookId:book.id,text,note:note.trim()||null,location:'text:'+offset,color:'yellow'},update:{}});
    content.push(...citationNodes({id,text,book:{title:book.title+' · 第 '+paragraph+' 段'}}));
    for(const p of note.trim().split(/\r?\n/))if(p)content.push({type:'paragraph',content:[{type:'text',text:p}]});
  }
  return db.post.upsert({where,create:{userId,slug,title:desk.title,published:false,content:JSON.stringify({type:'doc',content})},update:{},select:{id:true}});
}
