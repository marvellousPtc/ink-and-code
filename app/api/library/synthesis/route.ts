import { persistSynthesisDraft } from '@/lib/synthesis-store';
import { prisma } from '@/lib/prisma';
import { requireAuth, success, ApiError } from '@/lib/api-response';
import { parseSynthesisInput, SynthesisSourceError } from '@/lib/synthesis';

export async function POST(request: Request) {
  const { userId, error } = await requireAuth();
  if (error || !userId) return error ?? ApiError.unauthorized();
  let data;
  try { data = await request.json(); } catch { return ApiError.badRequest('无效的请求'); }
  let input;
  try { input = parseSynthesisInput(data); } catch (error) { return ApiError.badRequest((error as Error).message); }
  if (typeof data.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(data.requestId)) return ApiError.badRequest('无效的保存标识');
  try {
    const post = await persistSynthesisDraft(input, userId, data.requestId, prisma);
    return success(post);
  } catch (error) {
    if (error instanceof SynthesisSourceError) return ApiError.badRequest(error.message);
    return ApiError.internal('草稿保存失败，请重试');
  }
}
