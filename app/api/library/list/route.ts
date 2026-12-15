import type { Prisma } from '@prisma/client';
import { readerBook, visibleBooks } from '@/lib/personal-reading';
import { prisma } from '@/lib/prisma';
import { getCurrentUserId, success, ApiError } from '@/lib/api-response';

/**
 * GET /api/library/list
 * 获取私人书架。访客返回空列表。
 *
 * 如果用户已登录，会附带该用户的阅读进度。
 *
 * 查询参数：
 *   search: 搜索书名/作者
 *   sort: 排序方式 (recent | added | title) 默认 recent
 *   page: 页码 默认 1
 *   limit: 每页数量 默认 20
 */
export async function GET(request: Request) {
  try {
    const userId = await getCurrentUserId();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const sort = searchParams.get('sort') || 'recent';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20')));

    // 只显示当前账号的资料
    const where: Prisma.BookWhereInput = { AND: visibleBooks(userId) };
    const scope = searchParams.get('scope');

    if (scope === 'public') where.id = { in: [] };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Page after ordering by the reader's activity, including when there are
    // more than 24 books. Unread books follow in date order.
    const skip = (page - 1) * limit;
    const recent = userId && sort === 'recent';
    const [total, readCount] = await Promise.all([
      prisma.book.count({ where }),
      recent ? prisma.readingProgress.count({ where: { userId, book: where } }) : 0,
    ]);
    const read =
      recent && skip < readCount
        ? await prisma.readingProgress.findMany({
            where: { userId, book: where },
            orderBy: [{ lastReadAt: 'desc' }, { bookId: 'asc' }],
            skip,
            take: limit,
            select: { book: true, percentage: true, lastReadAt: true, totalReadTime: true },
          })
        : [];
    const remaining =
      read.length === limit
        ? []
        : await prisma.book.findMany({
            where: recent ? { ...where, progress: { none: { userId } } } : where,
            orderBy: [sort === 'title' ? { title: 'asc' } : { createdAt: 'desc' }, { id: 'asc' }],
            skip: Math.max(0, skip - readCount),
            take: limit - read.length,
            include: {
              progress: {
                where: { userId: userId ?? '' },
                select: { percentage: true, lastReadAt: true, totalReadTime: true },
              },
            },
          });
    const booksWithProgress = [
      ...read.map(({ book, ...progress }) => ({ ...book, progress })),
      ...remaining.map(({ progress, ...book }) => ({
        ...book,
        progress: userId ? (progress[0] ?? null) : null,
      })),
    ];

    return success({
      list: booksWithProgress.map(readerBook),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Failed to list books:', error);
    return ApiError.internal('获取书籍列表失败');
  }
}
