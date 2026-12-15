import { prisma } from '@/lib/prisma';
import { requireAuth, success, ApiError } from '@/lib/api-response';

export async function POST(request: Request) {
  const { userId, error } = await requireAuth();
  if (error || !userId) return error || ApiError.unauthorized();
  const data = await request.json().catch(() => null);
  if (!data || typeof data.id !== 'string' || !data.id) return ApiError.badRequest('缺少书籍 ID');
  const { count } = await prisma.book.deleteMany({ where: { id: data.id, userId } });
  return count ? success({ id: data.id }, '删除成功') : ApiError.notFound('书籍不存在');
}
