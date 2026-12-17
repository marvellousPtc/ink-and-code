import { requireAuth, success, ApiError } from '@/lib/api-response';
import { prisma } from '@/lib/prisma';
import { privateImport, savePrivateImport } from '@/lib/private-import';
import { referenceFailure, referenceForm } from '@/lib/reference-tracking/http';

export async function POST(request: Request) {
  try {
    const { userId, error } = await requireAuth();
    if (error || !userId) return error || ApiError.unauthorized();
    const form = await referenceForm(request);
    if (form.get('owner') !== userId) return ApiError.conflict('登录状态已改变，请刷新页面');
    if (form.get('purpose') !== 'private-reading') return ApiError.badRequest('请确认私人书架的存储说明');
    const payload = await privateImport(form);
    const book = await prisma.$transaction((tx) => savePrivateImport(tx, userId, payload), {
      timeout: 20_000,
    });
    return success(book);
  } catch (error) {
    return referenceFailure(error);
  }
}
