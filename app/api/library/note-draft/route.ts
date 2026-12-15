import { requireAuth, success, ApiError } from '@/lib/api-response';
import { draftFromNote } from '@/lib/synthesis-store';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const { userId, error } = await requireAuth();
  if (error || !userId) return error ?? ApiError.unauthorized();
  const data = await request.json().catch(() => null);
  if (typeof data?.noteId !== 'string' || !/^[\w-]{1,100}$/.test(data.noteId))
    return ApiError.badRequest('请选择一条笔记');
  try {
    const draft = await draftFromNote(prisma, userId, data.noteId);
    return draft ? success(draft) : ApiError.notFound('找不到这条笔记');
  } catch {
    return ApiError.internal('未能打开草稿，请重试');
  }
}
