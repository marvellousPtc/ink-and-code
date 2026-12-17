import { auth } from '@/lib/auth';
import { ApiError, success } from '@/lib/api-response';
import { prisma } from '@/lib/prisma';
import { getJournal, saveEntry, writeEntry } from '@/lib/journal-store';
import { draftFromNote } from '@/lib/synthesis-store';
import { readingError } from '@/lib/reading-error';

export async function GET() {
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) return ApiError.unauthorized();
    const result = success({ ...(await getJournal(prisma, userId)), userId });
    result.headers.set('Cache-Control', 'private, no-store');
    return result;
  } catch (error) {
    return readingError(error, '暂时无法读取个人记录');
  }
}

export async function POST(request: Request) {
  try {
    return await updateJournal(request);
  } catch (error) {
    return readingError(error, '暂时无法更新个人记录');
  }
}

async function updateJournal(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return ApiError.unauthorized();
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return ApiError.badRequest('请求格式错误');
  const data = await request.json().catch(() => null);
  if (!data || data.userId !== userId) return ApiError.badRequest('登录信息已变化，请刷新页面');
  const id = typeof data.id === 'string' ? data.id : '';
  if (data.action === 'delete' && id) {
    const { count } = await prisma.journalEntry.deleteMany({ where: { userId, id, kind: { not: 'read' } } });
    return count ? success({ id }) : ApiError.notFound('记录不存在');
  }
  if (data.action === 'draft' && id) {
    const post = id.startsWith('h-')
      ? await draftFromNote(prisma, userId, id.slice(2))
      : await writeEntry(prisma, userId, id);
    return post ? success(post) : ApiError.notFound('未找到记录');
  }
  if (data.action === 'save' && typeof data.requestId === 'string') {
    const entry = await saveEntry(prisma, userId, data.entry, data.requestId);
    if (entry) return success(entry);
  }
  return ApiError.badRequest('内容无效，或原记录已删除');
}
