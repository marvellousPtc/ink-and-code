import { NextResponse, type NextRequest } from 'next/server';

// The reader and writing desk are private. Keep legacy routes closed even
// on installations with old public posts or an old public library setting.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (
    /^\/(?:blog|u|together|api\/(?:ai|chat|together|follow|article\/public-(?:detail|list)|category\/public-list|library\/(?:upload|extract-covers)))(?:\/|$)/i.test(
      path,
    )
  ) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  const response = NextResponse.next();
  if (path.startsWith('/api/') && !path.startsWith('/api/auth/')) {
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
}

export const config = {
  matcher: ['/api/:path*', '/blog/:path*', '/u/:path*', '/together/:path*'],
};
