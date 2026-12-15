import { createHash } from 'node:crypto';
import type { Prisma, TogetherReading } from '@prisma/client';
import { lifetime, resolveStory, type TogetherRequest, type TogetherResult, type Outcome } from './together';

type Store = Pick<Prisma.TransactionClient, 'togetherReading'>;
const digest = (domain: string, key: string) =>
  createHash('sha256')
    .update(domain + '\0' + key)
    .digest('hex');

// Build responses from an allowlist. In particular, neither a waiting guest nor
// someone revisiting a forwarded link can see a participant's individual answers.
function project(
  room: TogetherReading | null,
  ticket: string,
  keyHash: string | null,
  now: Date,
): TogetherResult {
  if (!room || room.expiresAt <= now) return { state: 'unavailable' };
  const expires = room.expiresAt.getTime();
  if (!room.guestHash) return { state: keyHash === room.hostHash ? 'waiting' : 'open', ticket, expires };
  if (keyHash !== room.hostHash && keyHash !== room.guestHash) return { state: 'used' };
  return {
    state: 'finished',
    ticket,
    expires,
    matches: room.wishes,
    ...(room.ending && { ending: room.ending as Outcome['ending'] }),
  };
}

export async function runTogether(
  db: Store,
  request: TogetherRequest,
  now = new Date(),
): Promise<TogetherResult> {
  const table = db.togetherReading;
  // A retried creation gets the same invitation, without putting either private
  // reading key in the shared link, database, or URL query string.
  const ticket = request.op === 'create' ? digest('invite', request.key) : request.ticket;
  const id = digest('room', ticket);
  const keyHash = request.key ? digest('reader', request.key) : null;
  const active = { id, expiresAt: { gt: now } };
  if (request.op === 'create') {
    await table.deleteMany({ where: { expiresAt: { lte: now } } });
    const room = await table.upsert({
      where: { id },
      update: {},
      create: {
        id,
        hostHash: keyHash!,
        firstAnswer: request.send ?? null,
        wishes: request.wishes,
        expiresAt: new Date(now.getTime() + lifetime),
      },
    });
    return project(room, ticket, keyHash, now);
  }
  if (request.op === 'cancel') {
    const deleted = await table.deleteMany({ where: { ...active, hostHash: keyHash!, guestHash: null } });
    if (deleted.count) return { state: 'cancelled' };
  }
  const room = await table.findUnique({ where: { id } });
  if (!room || room.expiresAt <= now) {
    if (room) await table.deleteMany({ where: { id, expiresAt: { lte: now } } });
    return { state: 'unavailable' };
  }
  if (request.op === 'cancel' && keyHash !== room.hostHash) return { state: 'unavailable' };
  if (request.op === 'submit' && !room.guestHash && keyHash !== room.hostHash) {
    const result = resolveStory({ send: room.firstAnswer ?? undefined, wishes: room.wishes }, request);
    // Claim and erase the first response in the same conditional write.
    // A duplicate submit can recover its result, but cannot change its choices.
    const write = await table.updateMany({
      where: { ...active, guestHash: null },
      data: { guestHash: keyHash, firstAnswer: null, wishes: result.matches, ending: result.ending ?? null },
    });
    if (write.count) return { state: 'finished', ticket, expires: room.expiresAt.getTime(), ...result };
    return project(await table.findUnique({ where: { id } }), ticket, keyHash, now);
  }
  return project(room, ticket, keyHash, now);
}
