import { visibleBooks } from '@/lib/personal-reading';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUserId, ApiError } from '@/lib/api-response';

// 大文件代理需要更长的超时时间
export const maxDuration = 120; // 秒

/**
 * GET /api/library/file?id=xxx
 * 代理获取书籍文件内容（避免 CORS 问题）
 * 限当前账号拥有的文件
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return ApiError.badRequest('缺少书籍 ID');
    }

    const userId = await getCurrentUserId();
    if (!userId) return ApiError.unauthorized();
    const pdf = await prisma.privatePdf.findFirst({
      where: { bookId: id, book: { userId, isPrivate: true, format: 'pdf' } },
      select: { content: true },
    });
    if (pdf) {
      return new NextResponse(new Uint8Array(pdf.content), {
        headers: {
          'Content-Type': 'application/pdf',
          'Cache-Control': 'private, no-store',
          'Content-Disposition': 'inline; filename="reading.pdf"',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'",
        },
      });
    }
    const book = await prisma.book.findUnique({
      where: { id, isPrivate: false, AND: visibleBooks(userId) },
      select: {
        originalUrl: true,
        readableUrl: true,
        format: true,
      },
    });

    if (!book) {
      return ApiError.notFound('书籍不存在');
    }

    // 优先使用转换后的 URL
    const fileUrl = book.readableUrl || book.originalUrl;

    // 从 OSS 获取文件（流式传输，不缓冲整个文件到内存）
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 分钟超时

    const response = await fetch(fileUrl, {
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'error',
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return ApiError.internal(`文件获取失败: ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentLength = response.headers.get('content-length');

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    };
    if (contentLength) {
      headers['Content-Length'] = contentLength;
    }

    // 直接转发 OSS 的响应流，浏览器可以边下载边处理
    return new NextResponse(response.body, { headers });
  } catch (error) {
    console.error('Failed to proxy file:', error);
    return ApiError.internal('文件获取失败');
  }
}
