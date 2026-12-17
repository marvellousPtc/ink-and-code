import { refreshCollection } from '@/lib/collections/store';
import { collectionText, tableOfContents } from '@/lib/collections/types';
import { ReferenceError as BookError, htmlToText } from '@/lib/reference-tracking/extract';
import { readerBook, visibleBooks } from '@/lib/personal-reading';
import { prisma } from '@/lib/prisma';
import { getCurrentUserId, success, ApiError } from '@/lib/api-response';

/**
 * GET /api/library/detail?id=xxx
 * 获取书籍详情（含当前用户的进度、书签、划线笔记）
 *
 * 个人资料只允许本人查看。
 * 进度/书签/笔记仅返回当前登录用户的数据。
 */
export async function GET(request: Request) {
  try {
    const userId = await getCurrentUserId();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return ApiError.badRequest('缺少书籍 ID');
    }

    // 查询书籍基本信息
    const book = await prisma.book.findUnique({
      where: { id, AND: visibleBooks(userId) },
    });

    if (!book) {
      return ApiError.notFound('书籍不存在');
    }

    const refreshed =
      book.format === 'collection' && userId
        ? await prisma.$transaction((tx) => refreshCollection(tx, userId, id), { timeout: 20000 })
        : null;
    // 如果用户已登录，查询该用户的进度、书签、划线
    let progress = null;
    let bookmarks: unknown[] = [];
    let highlights: unknown[] = [];

    if (userId) {
      [progress, bookmarks, highlights] = await Promise.all([
        prisma.readingProgress.findUnique({
          where: { userId_bookId: { userId, bookId: id } },
        }),
        prisma.bookmark.findMany({
          where: { bookId: id, userId },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.highlight.findMany({
          where: { bookId: id, userId },
          orderBy: { createdAt: 'desc' },
        }),
      ]);
    }

    const payload: Record<string, unknown> = {
      ...readerBook(refreshed?.book ?? book),
      progress,
      bookmarks,
      highlights,
    };
    if (refreshed) {
      payload.personalText = collectionText(refreshed.volume.chapters);
      payload.contents = tableOfContents(refreshed.volume.chapters);
      payload.unavailable = !!refreshed.volume.unavailable;
    } else if (book.isPrivate && book.format !== 'pdf' && book.format !== 'epub') {
      const chapter = await prisma.bookChapter.findFirst({
        where: { bookId: id, book: { userId: userId! }, chapterIndex: 0 },
        select: { html: true },
      });
      if (!chapter) return ApiError.notFound('找不到这份资料');
      payload.personalText = htmlToText(chapter.html);
    }
    // 开发环境：方便在 Network 里确认请求是否带登录态、以及是否查到进度
    if (process.env.NODE_ENV === 'development') {
      payload._debug = { authenticated: !!userId, hasProgress: progress != null };
    }

    return success(payload);
  } catch (error) {
    if (error instanceof BookError) return ApiError.notFound(error.message);
    console.error('Failed to get book detail:', error);
    return ApiError.internal('获取书籍详情失败');
  }
}
