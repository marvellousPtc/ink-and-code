import { prisma } from '@/lib/prisma';
import BlogPageClient from './BlogPageClient';
import { publicPostFilter } from '@/lib/public-posts';

export const metadata = { title: '公开文章 · Ink&Code' };
export const dynamic = 'force-dynamic';

export default async function Articles() {
  const posts = await prisma.post.findMany({
    where: publicPostFilter,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      excerpt: true,
      tags: true,
      createdAt: true,
      category: { select: { name: true } },
      user: { select: { name: true, username: true } },
    },
  });
  return <BlogPageClient posts={posts.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))} />;
}
