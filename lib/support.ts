import type { Prisma } from '@prisma/client';
export const categories = ['使用问题', '订单与退款', '隐私与数据', '侵权反馈'] as const;
export const supportMessage = (v: unknown) =>
  typeof v === 'string' && v.length <= 1500 && !v.includes('\0') ? v.trim() : '';
export function ticketScope(userId: string, admin: boolean): Prisma.SupportTicketWhereInput {
  return admin ? {} : { userId };
}
export async function submitTicket(
  db: Prisma.TransactionClient,
  userId: string,
  category: string,
  message: string,
) {
  const body = supportMessage(message);
  if (!categories.some((c) => c === category) || !body) return false;
  const count = await db.supportTicket.count({
    where: { userId, createdAt: { gt: new Date(Date.now() - 3600000) } },
  });
  if (count >= 5) return false;
  await db.supportTicket.create({ data: { userId, category, message: body } });
  return true;
}
