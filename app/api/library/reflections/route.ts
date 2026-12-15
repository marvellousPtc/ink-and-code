import { requireAuth, success, ApiError } from '@/lib/api-response';
import { prisma } from '@/lib/prisma';
import { parseReplay } from '@/lib/reading-replay';
import { recordReplay } from '@/lib/reading-replay-store';

export async function POST(request: Request) {
  const { userId, error } = await requireAuth();
  if (error || !userId) return error ?? ApiError.unauthorized();
  let input;
  try {
    input = parseReplay(await request.json());
  } catch (e) {
    return ApiError.badRequest(e instanceof SyntaxError ? '无效的请求' : (e as Error).message);
  }
  try {
    const entry = await recordReplay(prisma, userId, input);
    return entry ? success(entry) : ApiError.notFound('划线已删除或无法访问');
  } catch {
    return ApiError.internal('判断未保存，请重试');
  }
}
