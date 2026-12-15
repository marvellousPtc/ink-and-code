import { logReading } from "@/lib/journal-store";
import { visibleBooks } from '@/lib/personal-reading';
import { prisma } from '@/lib/prisma';
import { requireAuth, success, ApiError } from '@/lib/api-response';

/**
 * GET /api/library/progress?bookId=xxx
 * 获取当前用户的阅读进度
 */
export async function GET(request: Request) {
  try {
    const { userId, error: authError } = await requireAuth();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');

    if (!bookId) {
      return ApiError.badRequest('缺少 bookId');
    }

    const progress = await prisma.readingProgress.findUnique({
      where: {
        userId_bookId: { userId: userId!, bookId },
        book: visibleBooks(userId),
      },
    });

    return success(progress);
  } catch (error) {
    console.error('Failed to get progress:', error);
    return ApiError.internal('获取进度失败');
  }
}

/**
 * POST /api/library/progress
 * 保存阅读进度（upsert）
 * 
 * 仅允许读写当前账号自己书架上的进度。
 * 
 * Body: {
 *   bookId: string;
 *   currentLocation?: string;
 *   percentage?: number;
 *   readTimeDelta?: number; // 本次阅读新增秒数
 * }
 */
export async function POST(request: Request) {
  try {
    const { userId, error: authError } = await requireAuth();
    if (authError) return authError;

    const data = await request.json();
    if (data.owner !== undefined && data.owner !== userId) return ApiError.badRequest("登录信息已变化，请刷新页面");
    const { bookId, currentLocation, percentage, readTimeDelta, pageNumber, settingsFingerprint } = data;

    if (!bookId) {
      return ApiError.badRequest('缺少 bookId');
    }

    // 验证书籍存在及当前账号的访问权限
    const book = await prisma.book.findUnique({
      where: { id: bookId, AND: visibleBooks(userId) },
      select: { id: true },
    });
    if (!book) {
      return ApiError.notFound('书籍不存在');
    }

    const progress = await prisma.readingProgress.upsert({
      where: {
        userId_bookId: { userId: userId!, bookId },
      },
      create: {
        userId: userId!,
        bookId,
        currentLocation: currentLocation || null,
        percentage: percentage || 0,
        lastReadAt: new Date(),
        totalReadTime: readTimeDelta || 0,
        pageNumber: pageNumber ?? null,
        settingsFingerprint: settingsFingerprint ?? null,
      },
      update: {
        ...(currentLocation !== undefined && { currentLocation }),
        ...(percentage !== undefined && { percentage }),
        ...((currentLocation !== undefined || percentage !== undefined) && { lastReadAt: new Date() }),
        ...(readTimeDelta && {
          totalReadTime: { increment: readTimeDelta },
        }),
        ...(pageNumber !== undefined && { pageNumber }),
        ...(settingsFingerprint !== undefined && { settingsFingerprint }),
      },
    });

    if (percentage !== undefined || readTimeDelta > 0) await logReading(prisma,userId!,bookId);
    return success(progress);
  } catch (error) {
    console.error('Failed to save progress:', error);
    return ApiError.internal('保存进度失败');
  }
}
