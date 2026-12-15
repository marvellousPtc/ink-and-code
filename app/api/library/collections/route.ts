import { prisma } from '@/lib/prisma';
import { ApiError, getCurrentUserId, success, error } from '@/lib/api-response';
import { parseSource, parseFront, preview, saveCollection } from '@/lib/collections/store';
import { ReferenceError as BookError } from '@/lib/reference-tracking/extract';

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return ApiError.unauthorized();
  const [folders, posts] = await Promise.all([
    prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.post.findMany({
      where: { userId, deletedByAdmin: false },
      select: { id: true, title: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    }),
  ]);
  return success({
    userId,
    choices: [
      ...folders.map((f) => ({ ...f, kind: 'folder' })),
      ...posts.map((p) => ({ id: p.id, name: p.title, kind: 'post' })),
    ],
  });
}

export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return ApiError.unauthorized();
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 10000
  )
    return ApiError.badRequest('无效请求');
  const data = await request.json().catch(() => null);
  if (!data || data.owner !== userId) return ApiError.conflict('登录账号已变化，请刷新页面');
  try {
    const source = parseSource(data.source);
    if (data.action === 'preview') return success(await preview(prisma, userId, source));
    const front = parseFront(data.front);
    if (data.action === 'save' && typeof data.sync === 'boolean') {
      const result = await prisma.$transaction((tx) => saveCollection(tx, userId, source, front, data.sync), {
        timeout: 20000,
      });
      return success(result);
    }
    if (data.action !== 'pdf' && data.action !== 'epub') return ApiError.badRequest('不支持的操作');
    const volume = { ...(await preview(prisma, userId, source)), ...front };
    const { pdf, epub } = await import('@/lib/collections/export');
    const file = data.action === 'pdf' ? await pdf(volume) : await epub(volume);
    return new Response(new Uint8Array(file), {
      headers: {
        'Content-Type': data.action === 'pdf' ? 'application/pdf' : 'application/epub+zip',
        'Content-Disposition':
          "attachment; filename*=UTF-8''" +
          encodeURIComponent(front.title).replaceAll("'", '%27') +
          '.' +
          data.action,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    if (e instanceof BookError) return error(e.message, e.status);
    console.error('Collection operation failed', e instanceof Error ? e.name : 'unknown');
    return ApiError.internal('未能制作文集，请稍后重试');
  }
}
