import type { Prisma } from '@prisma/client';
import { offers } from './offers';

type Store = Pick<Prisma.TransactionClient, 'trialOrder'>;

// These records only acknowledge a preview. They grant no paid entitlement.
export async function updateTrial(db: Store, userId: string, form: FormData) {
  const offer = offers.find((p) => p.id === form.get('plan'));
  if (!offer || !userId || userId !== form.get('owner')) return false;
  const plan = offer.id;
  if (form.get('action') === 'remove') {
    const id = form.get('id');
    if (typeof id !== 'string' || !id) return false;
    const { count } = await db.trialOrder.deleteMany({ where: { id, userId, plan } });
    return count === 1;
  }
  if (form.get('action') !== 'confirm' || form.get('agree') !== 'yes') return false;
  await db.trialOrder.upsert({
    where: { userId_plan: { userId, plan } },
    create: { userId, plan, days: offer.days, listFen: offer.fen },
    update: {},
  });
  return true;
}
