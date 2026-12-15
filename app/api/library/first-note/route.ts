import { requireAuth, success, ApiError } from '@/lib/api-response';
import { parseFirstNote } from '@/lib/first-note';
import { saveFirstNote } from '@/lib/first-note-store';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const { userId, error } = await requireAuth();
  if (error || !userId) return error ?? ApiError.unauthorized();
  const input = parseFirstNote(await request.json().catch(() => null));
  if (!input) return ApiError.badRequest('请选一句原文，写下 1 到 500 字的想法。');
  try {
    const note = await prisma.$transaction((tx) => saveFirstNote(tx, userId, input));
    return success(note);
  } catch {
    return ApiError.internal('暂时没有保存成功，请重试。');
  }
}
