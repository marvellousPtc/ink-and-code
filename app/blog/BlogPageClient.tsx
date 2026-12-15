'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, PenLine, Search } from 'lucide-react';
import s from './blog.module.css';
type Post = {
  id: string;
  title: string;
  excerpt: string | null;
  tags: string[];
  createdAt: string;
  category: { name: string } | null;
  user: { name: string | null; username: string | null };
};
export default function BlogPageClient({ posts }: { posts: Post[] }) {
  const [term, setTerm] = useState(''),
    [category, setCategory] = useState(''),
    [limit, setLimit] = useState(20);
  const categories = [...new Set(posts.flatMap((p) => (p.category ? [p.category.name] : [])))];
  const results = posts.filter(
    (p) =>
      (!category || p.category?.name === category) &&
      [p.title, p.excerpt, p.user.name, p.user.username, ...p.tags]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  return (
    <div className="desk">
      <div className="pageHead">
        <h1>公开文章</h1>
        <Link href="/admin" className="inkButton">
          <PenLine size={16} />
          去写作
        </Link>
      </div>
      <div className={s.feed}>
        <aside>
          <label className="inkField">
            <Search size={17} />
            <input
              type="search"
              placeholder="搜索文章、作者、标签"
              aria-label="搜索文章"
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                setLimit(20);
              }}
            />
          </label>
          <div>
            {['', ...categories].map((name) => (
              <button
                key={name}
                aria-pressed={category === name}
                onClick={() => {
                  setCategory(name);
                  setLimit(20);
                }}
              >
                {name || '全部文章'}
                <span>{(name ? posts.filter((p) => p.category?.name === name) : posts).length}</span>
              </button>
            ))}
          </div>
        </aside>
        <section className="min-w-0">
          {results.slice(0, limit).map((p) => (
            <article key={p.id}>
              <div>
                {p.user.username ? (
                  <Link href={'/u/' + p.user.username}>{p.user.name || p.user.username}</Link>
                ) : (
                  p.user.name
                )}
                <time>
                  {new Date(p.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })}
                </time>
              </div>
              <Link href={'/blog/' + p.id}>
                <h2>
                  {p.title}
                  <ArrowUpRight size={21} />
                </h2>
                {p.excerpt && <p>{p.excerpt}</p>}
              </Link>
              {!!p.tags.length && (
                <div className="mt-4">
                  {p.tags.map((t, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setTerm(t);
                        setCategory('');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
          {!results.length && (
            <div className="inkEmpty">
              {posts.length ? '暂无匹配的文章' : '暂无公开文章'}
              {posts.length > 0 && (
                <button
                  className="lineButton"
                  onClick={() => {
                    setCategory('');
                    setTerm('');
                  }}
                >
                  清除筛选
                </button>
              )}
            </div>
          )}
          {results.length > limit && (
            <button className="lineButton mt-4" onClick={() => setLimit(limit + 20)}>
              加载更多
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
