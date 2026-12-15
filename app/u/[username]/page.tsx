import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Github, Globe, Linkedin, Twitter, Calendar, ArrowRight, BookOpen } from 'lucide-react';
import FollowButton from '@/app/components/FollowButton';
import FollowStats from '@/app/components/FollowStats';

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { username } = await params;
  const user = await prisma.user.findUnique({
    where: { username, profileHidden: false, bannedAt: null },
    select: { name: true, headline: true },
  });

  if (!user) {
    return { title: '用户不存在' };
  }

  return {
    title: `${user.name || username} - Ink&Code`,
    description: user.headline || `${user.name || username} 的个人主页`,
  };
}

export default async function UserPublicPage({ params }: Props) {
  const { username } = await params;

  // 获取用户信息和文章
  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      siteConfig: true,
      posts: {
        where: {
          published: true,
          bannedAt: null,
          deletedByAdmin: false,
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          tags: true,
          createdAt: true,
          coverImage: true,
        },
      },
      _count: {
        select: {
          followers: true,
          following: true,
        },
      },
    },
  });

  if (!user) {
    notFound();
  }

  // 检查用户是否被禁用或资料被隐藏
  if (user.bannedAt || user.profileHidden) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="bg-glow" />
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-card border border-card-border flex items-center justify-center">
            <span className="text-3xl">🚫</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            {user.bannedAt ? '该用户已被封禁' : '该用户已隐藏个人资料'}
          </h1>
          <p className="text-muted mb-6">
            {user.bannedAt
              ? '该用户因违反社区规定已被封禁，无法查看其内容。'
              : '该用户选择隐藏个人资料，暂时无法查看。'}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors"
          >
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  const siteConfig = user.siteConfig;
  const followersCount = user._count.followers;
  const followingCount = user._count.following;
  const socialLinks = [
    { url: siteConfig?.githubUrl, icon: Github, label: 'GitHub' },
    { url: siteConfig?.twitterUrl, icon: Twitter, label: 'Twitter' },
    { url: siteConfig?.linkedinUrl, icon: Linkedin, label: 'LinkedIn' },
    { url: siteConfig?.websiteUrl, icon: Globe, label: 'Website' },
  ].filter((l) => l.url);

  const displayName = siteConfig?.siteName || user.name || username || '创作空间';
  const tagline = siteConfig?.siteTagline || user.headline || '';

  return (
    <div className="desk max-w-4xl!">
      <section className="inkPanel p-6 md:p-10 mb-12 flex flex-col sm:flex-row gap-6">
        {user.image ? (
          <img src={user.image} className="w-20 h-20 rounded-full object-cover" alt="" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-[var(--tint)] shrink-0 grid place-items-center text-3xl font-bold">
            {displayName.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1 break-words">
          <h1>{displayName}</h1>
          {tagline && <p className="mt-3 text-lg">{tagline}</p>}
          {user.bio && <p className="mt-3 text-muted leading-relaxed">{user.bio}</p>}
          <div className="rowBetween mt-6">
            <div className="rowActions">
              <FollowStats
                userId={user.id}
                initialFollowing={followingCount}
                initialFollowers={followersCount}
              />
              <FollowButton userId={user.id} />
            </div>
            <div className="rowActions">
              {socialLinks.map(({ url, icon: Icon, label }) => (
                <a
                  key={label}
                  href={url!}
                  title={label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="iconButton"
                >
                  <Icon size={17} />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="pb-10">
        <div className="rowBetween mb-6">
          <h2 className="text-2xl font-semibold">最新文章</h2>
          <span className="text-muted">{user.posts.length} 篇</span>
        </div>
        {user.posts.length ? (
          user.posts.map((post) => (
            <Link
              href={`/u/${username}/${post.slug}`}
              key={post.id}
              className="group flex gap-5 items-center py-6 border-t border-card-border"
            >
              <div className="min-w-0 flex-1">
                <span className="rowActions text-sm text-muted">
                  <Calendar size={14} />
                  {post.createdAt.toLocaleDateString('zh-CN')}
                  {post.tags.map((t, i) => (
                    <span key={i}>#{t}</span>
                  ))}
                </span>
                <h3 className="text-xl sm:text-2xl font-semibold mt-3 break-words">{post.title}</h3>
                {post.excerpt && (
                  <p className="mt-3 line-clamp-2 text-muted leading-relaxed">{post.excerpt}</p>
                )}
              </div>
              {post.coverImage && (
                <img
                  className="hidden sm:block w-32 h-24 object-cover rounded-xl"
                  src={post.coverImage}
                  alt=""
                />
              )}
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          ))
        ) : (
          <div className="inkPanel inkEmpty">
            <BookOpen size={26} />
            暂无文章
          </div>
        )}
      </section>
    </div>
  );
}
