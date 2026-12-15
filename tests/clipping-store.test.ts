import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { initialDesk } from '../lib/clippings';
import { saveClippings } from '../lib/clipping-store';
import { getStoredBaseline, createTrack, importRevision, getTrackDetail } from '../lib/reference-tracking/store';
import { findLinkedHighlights } from '../lib/reference-tracking/matching';

test('private clips → notes → draft → revision finds the actual linked draft, even after a retry',
 {skip:process.env.REFERENCE_DB_TEST!=='1'},async()=>{
 const db=new PrismaClient(),rollback=new Error('rollback');
 try{await db.$transaction(async tx=>{
   const {id}=await tx.user.create({data:{email:randomUUID()+'@example.invalid'}});
   const input={...initialDesk,clips:[{source:1,line:0,note:'<b>我的想法</b>'},...initialDesk.clips]};
   const first=await saveClippings(tx,id,input);
   assert.deepEqual(await saveClippings(tx,id,input),first);
   const post=await tx.post.findUniqueOrThrow({where:{id:first.id}});
   assert.equal(post.published,false);
   assert.equal(findLinkedHighlights(post.content).size,2);
   assert.equal(await tx.book.count({where:{userId:id,isPrivate:true}}),2);
   const mark=await tx.highlight.findFirstOrThrow({where:{userId:id,note:{contains:'想法'}}});
   const baseline=await getStoredBaseline(tx,id,mark.bookId);
   const track=await createTrack(tx,id,mark.bookId,baseline);
   await importRevision(tx,id,track.id,1,randomUUID(),{...baseline,text:baseline.text.replace('一年','两年')});
   const report=await getTrackDetail(tx,id,track.id);
   assert.equal(report.impacts[0].posts[0].id,first.id);
   throw rollback;
  });}catch(e){if(e!==rollback)throw e}finally{await db.$disconnect()}
});
