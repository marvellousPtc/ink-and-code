import { cache } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getPostBySlugFromFiles } from '@/lib/posts';
import { publicPostFilter } from '@/lib/public-posts';
import TiptapRenderer from '@/app/components/TiptapRenderer';
import TableOfContents from '@/app/components/TableOfContents';
import Giscus from '@/app/components/Giscus';
import s from '../blog.module.css';

type Props = { params: Promise<{ id: string }> };
const getPost = cache(async (id: string) => {
  const options = { include: { user: { select: { name: true, username: true } } } };
  const post =
    (await prisma.post.findFirst({ ...options, where: { id, ...publicPostFilter } })) ??
    (await prisma.post.findFirst({ ...options, where: { slug: id, ...publicPostFilter } }));
  if (post) return post;
  const file = getPostBySlugFromFiles(id);
  if (!file) notFound();
  return { ...file, createdAt: new Date(file.date), user: { name: 'Ink&Code', username: null } };
});
export async function generateMetadata({ params }: Props) {
  const post = await getPost((await params).id);
  return { title: post.title + ' · Ink&Code', description: post.excerpt || post.title };
}
export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).id);
  return (
    <div className={s.post}>
      <Link href="/blog" className={s.back}>
        <ArrowLeft size={16} />
        公开文章
      </Link>
      <article className="min-w-0">
        <header>
          <div className={s.byline}>
            {post.user.username ? (
              <Link href={'/u/' + post.user.username}>{post.user.name || post.user.username}</Link>
            ) : (
              post.user.name
            )}
            <time>{post.createdAt.toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })}</time>
            {post.tags.map((tag, i) => (
              <span key={i}>#{tag}</span>
            ))}
          </div>
          <h1>{post.title}</h1>
          {post.excerpt && <p>{post.excerpt}</p>}
        </header>
        <TiptapRenderer content={post.content} />
        <Giscus />
        <Link className="lineButton mt-12" href="/blog">
          <ArrowLeft size={15} />
          返回文章
        </Link>
      </article>
      <aside>
        <TableOfContents content={post.content} />
      </aside>
    </div>
  );
}
