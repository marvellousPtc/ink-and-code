import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { persistSynthesisDraft } from '../lib/synthesis-store';
import { parseSynthesisInput } from '../lib/synthesis';

// Opt in explicitly. Every fixture and draft is rolled back, even on failure.
test('database: scoped sources, editor JSON and retry after source deletion', {skip: process.env.SYNTHESIS_DB_TEST !== '1'}, async () => {
  const prisma = new PrismaClient({log:[]});
  const rollback = new Error('rollback successful test');
  try {
    await prisma.$transaction(async tx => {
      const suffix = randomUUID();
      const owner = await tx.user.create({data:{email:`synthesis-${suffix}@example.invalid`}});
      const other = await tx.user.create({data:{email:`synthesis-other-${suffix}@example.invalid`}});
      const book = await tx.book.create({data:{title:'测试来源',format:'txt',originalUrl:'https://example.invalid/test.txt',fileSize:1,userId:owner.id}});
      const highlight = await tx.highlight.create({data:{userId:owner.id,bookId:book.id,text:'引用原文',location:'0',note:'个人理解'}});
      const input = parseSynthesisInput({question:'一个问题',conclusion:'一个判断',sources:[{id:highlight.id,role:'support'}]});
      await assert.rejects(persistSynthesisDraft(input,other.id,randomUUID(),tx), /不可访问/);
      assert.equal(await tx.post.count({where:{userId:other.id}}),0);
      const requestId = randomUUID();
      const saved = await persistSynthesisDraft(input,owner.id,requestId,tx);
      const post = await tx.post.findUniqueOrThrow({where:{id:saved.id}});
      assert.equal(post.published,false);
      assert.equal(post.userId,owner.id);
      assert.equal(JSON.parse(post.content).content[3].content[0].content[0].text,'引用原文');
      await tx.highlight.delete({where:{id:highlight.id}});
      const retry = await persistSynthesisDraft(input,owner.id,requestId,tx);
      assert.equal(retry.id,saved.id);
      assert.equal(await tx.post.count({where:{userId:owner.id}}),1);
      await assert.rejects(persistSynthesisDraft(input,owner.id,randomUUID(),tx), /不可访问/);
      throw rollback;
    },{timeout:20000});
  } catch (error) { if(error !== rollback) throw error; }
  finally { await prisma.$disconnect(); }
});
