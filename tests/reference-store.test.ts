import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import {
  getTrackingSources,
  createTrack,
  importRevision,
  reviewImpact,
  getTrackDetail,
} from '../lib/reference-tracking/store';
const file = (text: string) => ({ text, label: '资料版本', fileName: 'source.txt', format: 'txt' });
test(
  'private revision workflow retains history, identifies linked drafts and prevents stale writes',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const prisma = new PrismaClient({ log: [] });
    const rollback = new Error('rollback');
    try {
      await prisma.$transaction(
        async (tx) => {
          const suffix = randomUUID();
          const owner = await tx.user.create({ data: { email: `ref-${suffix}@example.invalid` } });
          const other = await tx.user.create({ data: { email: `ref-other-${suffix}@example.invalid` } });
          const book = await tx.book.create({
            data: {
              userId: owner.id,
              title: '接口文档',
              format: 'txt',
              originalUrl: 'https://example.invalid/test',
              fileSize: 1,
            },
          });
          const highlight = await tx.highlight.create({
            data: {
              userId: owner.id,
              bookId: book.id,
              text: '默认超时为30秒',
              note: '客户端等30秒',
              location: '0',
            },
          });
          const post = await tx.post.create({
            data: {
              userId: owner.id,
              title: '方案',
              slug: suffix,
              content: JSON.stringify({
                type: 'doc',
                content: [
                  {
                    type: 'text',
                    text: 'quote',
                    marks: [{ type: 'link', attrs: { href: `/library/notes/${highlight.id}` } }],
                  },
                ],
              }),
            },
          });
          await assert.rejects(createTrack(tx, other.id, book.id, file('默认超时为30秒，请勿重复请求。')));
          const track = await createTrack(tx, owner.id, book.id, file('默认超时为30秒，请勿重复请求。'));
          await assert.rejects(getTrackDetail(tx, other.id, track.id));
          const key = randomUUID();
          const revision = await importRevision(
            tx,
            owner.id,
            track.id,
            1,
            key,
            file('默认超时为10秒，请勿重复请求。'),
          );
          assert.equal(revision.number, 2);
          assert.equal((await getTrackingSources(tx, owner.id)).tracks[0].pending, 1);
          assert.equal((await getTrackingSources(tx, other.id)).tracks.length, 0);
          const retry = await importRevision(
            tx,
            owner.id,
            track.id,
            1,
            key,
            file('默认超时为10秒，请勿重复请求。'),
          );
          assert.equal(retry.id, revision.id);
          await assert.rejects(
            importRevision(tx, owner.id, track.id, 1, randomUUID(), file('默认超时为5秒，请勿重复请求。')),
          );
          const detail = await getTrackDetail(tx, owner.id, track.id);
          const impact = detail.impacts[0];
          assert.equal(impact.analysis.status, 'changed');
          assert.equal(impact.posts[0].id, post.id);
          await assert.rejects(reviewImpact(tx, other.id, impact.id, 2, 0, 'adopt', '已核对'));
          await reviewImpact(tx, owner.id, impact.id, 2, 0, 'adopt', '以后按10秒复核');
          await assert.rejects(reviewImpact(tx, owner.id, impact.id, 2, 0, 'keep', '并发旧请求'));
          assert.equal((await getTrackingSources(tx, owner.id)).tracks[0].pending, 0);
          const stored = await tx.referenceAnchor.findUniqueOrThrow({ where: { id: impact.anchorId } });
          assert.equal(stored.baselineNumber, 2);
          assert.equal(
            (await tx.highlight.findUniqueOrThrow({ where: { id: highlight.id } })).text,
            '默认超时为30秒',
          );
          assert.equal(
            (await tx.post.findUniqueOrThrow({ where: { id: post.id } })).content.includes('30秒'),
            false,
          );
          await importRevision(
            tx,
            owner.id,
            track.id,
            2,
            randomUUID(),
            file('前言\n默认超时为10秒，请勿重复请求。'),
          );
          const latest = await getTrackDetail(tx, owner.id, track.id);
          assert.notEqual(latest.impacts[0].analysis.status, 'changed');
          const history = await getTrackDetail(tx, owner.id, track.id, 2);
          assert.equal(history.impacts[0].reviews[0].comment, '以后按10秒复核');
          await tx.highlight.delete({ where: { id: highlight.id } });
          await tx.post.delete({ where: { id: post.id } });
          const retained = await getTrackDetail(tx, owner.id, track.id, 2);
          assert.equal(retained.impacts[0].originalQuote, '默认超时为30秒');
          assert.equal(retained.impacts[0].posts[0].available, false);
          assert.equal(await tx.referenceRevision.count({ where: { trackId: track.id } }), 3);
          throw rollback;
        },
        { timeout: 30000 },
      );
    } catch (error) {
      if (error !== rollback) throw error;
    } finally {
      await prisma.$disconnect();
    }
  },
);
