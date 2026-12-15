import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import {
  parseTogetherRequest,
  resolveStory,
  lifetime,
  plans,
  sharedWishes,
  type TogetherRequest,
} from '../lib/together';
import { runTogether } from '../lib/together-store';
import { fragment, parseLink } from '../app/together/rooms';

const key = () => randomBytes(24).toString('hex');
const ticket = randomBytes(32).toString('hex');

test('story choices produce every ending and only shared wishes', () => {
  const endings = ['missed', 'second', 'first', 'both'];
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++)
      for (let i = 0; i < 4; i++) {
        const result = resolveStory({ send: !!(i & 2), wishes: a }, { send: !!(i & 1), wishes: b });
        assert.equal(result.ending, endings[i]);
        for (let bit = 1; bit <= 4; bit *= 2)
          assert.equal(!!(result.matches & bit), !!(a & bit) && !!(b & bit));
      }
});

test('share links use invitation only and reject malformed keys and choices', () => {
  const input = { op: 'submit', ticket, key: key(), send: false, wishes: 7 };
  const room = { role: 'invite' as const, ticket };
  assert.deepEqual(parseLink(fragment(room)), room);
  assert.equal(parseLink('#invite=' + ticket + '=x'), null);
  assert.equal(parseLink('#host='), null);
  assert.ok(!fragment(room).includes(input.key));
  assert.deepEqual(parseTogetherRequest({ ...input, extra: 'ignored' }), input);
  assert.deepEqual(parseTogetherRequest({ op: 'status', ticket }), { op: 'status', ticket });
  for (const bad of [
    { op: 'peek' },
    { key: 'test' },
    { ticket: 'short' },
    { send: 1 },
    { wishes: 8 },
    { wishes: -1 },
    { wishes: 2.5 },
    { wishes: '1' },
  ]) {
    assert.equal(parseTogetherRequest({ ...input, ...bad }), null);
  }
});

test(
  'paired reading stays private across refresh, conflicting replies, cancellation and expiration',
  { skip: process.env.TOGETHER_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient({ log: [] });
    const host = key(),
      guest = key(),
      other = key(),
      time = new Date();
    const create = { op: 'create', key: host, send: true, wishes: 3 } as const;
    const rollback = new Error('test finished');
    try {
      await db.$transaction(
        async (tx) => {
          const run = (r: TogetherRequest, offset = 0) => runTogether(tx, r, new Date(+time + offset));
          const initial = await run(create);
          assert.ok(initial.state === 'waiting');
          const { ticket, expires } = initial;
          assert.equal(expires, +time + lifetime);
          assert.deepEqual(await run({ ...create, send: false, wishes: 7 }), initial);
          assert.deepEqual(await run({ op: 'status', ticket, key: guest }), {
            state: 'open',
            ticket,
            expires,
          });
          assert.deepEqual(await run({ op: 'status', ticket }), { state: 'open', ticket, expires });
          assert.deepEqual(await run({ op: 'cancel', ticket, key: other }), { state: 'unavailable' });
          assert.deepEqual(await run({ op: 'submit', ticket, key: host, send: false, wishes: 7 }), initial);
          const submit = { op: 'submit', ticket, key: guest, send: false, wishes: 6 } as const;
          const done = await run(submit);
          assert.deepEqual(done, { state: 'finished', ticket, expires, ending: 'first', matches: 2 });
          assert.deepEqual(await run({ ...submit, send: true, wishes: 7 }), done);
          assert.deepEqual(await run({ op: 'status', ticket, key: host }), done);
          assert.deepEqual(await run({ op: 'status', ticket, key: guest }), done);
          assert.deepEqual(await run({ op: 'cancel', ticket, key: host }), done);
          assert.deepEqual(await run({ op: 'status', ticket }), { state: 'used' });
          assert.deepEqual(await run({ ...submit, key: other }), { state: 'used' });
          const persisted = await tx.togetherReading.findFirstOrThrow({
            where: { expiresAt: new Date(expires) },
          });
          assert.equal(persisted.firstAnswer, null);
          assert.equal(persisted.wishes, 2);
          for (const secret of [host, guest, ticket]) assert.ok(!JSON.stringify(persisted).includes(secret));
          assert.deepEqual(await run({ op: 'status', ticket, key: host }, lifetime), {
            state: 'unavailable',
          });
          const fresh = { ...create, key: key() };
          const waiting = await run(fresh);
          assert.ok(waiting.state === 'waiting');
          assert.deepEqual(await run({ op: 'cancel', key: fresh.key, ticket: waiting.ticket }), {
            state: 'cancelled',
          });
          assert.deepEqual(await run({ ...submit, ticket: waiting.ticket }), { state: 'unavailable' });
          throw rollback;
        },
        { timeout: 10000 },
      );
    } catch (e) {
      if (e !== rollback) throw e;
    } finally {
      await db.$disconnect();
    }
  },
);

test(
  'two simultaneous guests cannot both claim a single invitation',
  { skip: process.env.TOGETHER_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient({ log: [] });
    const hostKey = key();
    let createdId: string | undefined;
    try {
      const start = await runTogether(db, { op: 'create', key: hostKey, wishes: 3, send: true });
      assert.ok(start.state === 'waiting');
      const { ticket } = start;
      const { createHash } = await import('node:crypto');
      createdId = createHash('sha256')
        .update('room\0' + ticket)
        .digest('hex');
      const replies = await Promise.all(
        [false, true].map((send) =>
          runTogether(db, { op: 'submit', key: key(), ticket, wishes: send ? 1 : 2, send }),
        ),
      );
      assert.deepEqual(replies.map((r) => r.state).sort(), ['finished', 'used']);
      assert.deepEqual(
        await runTogether(db, { op: 'status', key: hostKey, ticket }),
        replies.find((r) => r.state === 'finished'),
      );
    } finally {
      if (createdId) await db.togetherReading.deleteMany({ where: { id: createdId } });
      await db.$disconnect();
    }
  },
);

test('each activity matches independently and has a unique invitation', () => {
  assert.equal(plans.length, 12);
  assert.equal(new Set(plans.map((plan) => plan.name)).size, plans.length);
  assert.equal(new Set(plans.map((plan) => plan.invite)).size, plans.length);
  const all = 2 ** plans.length - 1;
  for (let i = 0; i < plans.length; i++) {
    const choice = 1 << i;
    assert.deepEqual(resolveStory({ wishes: all }, { wishes: choice }), { matches: choice });
    assert.equal(sharedWishes(choice, all ^ choice), 0);
    assert.equal(sharedWishes(choice, choice), choice);
  }
  assert.deepEqual(resolveStory({ wishes: 2, send: true }, { wishes: 6 }), { matches: 2 });
});

test('wish grid accepts one or more valid activities without a character answer', () => {
  for (const request of [
    { op: 'create', key: key() },
    { op: 'submit', key: key(), ticket },
  ]) {
    const wishes = 2 ** plans.length - 1;
    assert.deepEqual(parseTogetherRequest({ ...request, wishes }), { ...request, wishes });
    for (const invalid of [0, -1, 1.1, '2', wishes + 1, undefined, true]) {
      assert.equal(parseTogetherRequest({ ...request, wishes: invalid }), null);
    }
  }
});

test(
  'online grid shares only common wishes, including the last activity, on both devices and on reload',
  { skip: process.env.TOGETHER_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient({ log: [] });
    const rollback = new Error('test finished');
    try {
      await db.$transaction(async (tx) => {
        const last = 1 << (plans.length - 1);
        for (const pick of [last, 1 << 8]) {
          const host = key(),
            guest = key();
          const created = await runTogether(tx, { op: 'create', key: host, wishes: last | (1 << 6) });
          assert.ok(created.state === 'waiting');
          const { ticket, expires } = created;
          assert.deepEqual(await runTogether(tx, { op: 'status', ticket, key: guest }), {
            state: 'open',
            ticket,
            expires,
          });
          const actual = await runTogether(tx, { op: 'submit', ticket, key: guest, wishes: pick | (1 << 9) });
          const expected = { state: 'finished', ticket, expires, matches: pick === last ? last : 0 };
          assert.deepEqual(actual, expected);
          for (const reader of [host, guest])
            assert.deepEqual(await runTogether(tx, { op: 'status', ticket, key: reader }), expected);
          assert.deepEqual(await runTogether(tx, { op: 'status', ticket }), { state: 'used' });
        }
        throw rollback;
      });
    } catch (err) {
      if (err !== rollback) throw err;
    } finally {
      await db.$disconnect();
    }
  },
);
