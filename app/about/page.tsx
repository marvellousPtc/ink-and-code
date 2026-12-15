import Link from 'next/link';
import type { Metadata } from 'next';
import { BookOpen, PenLine, ArrowUpRight, Highlighter } from 'lucide-react';
import styles from '../components/site/site.module.css';

export const metadata: Metadata = { title: '关于产品 — Ink&Code' };

export default function AboutPage() {
  return (
    <div className={styles.surface}>
      <div className={styles.wrap}>
        <section className={styles.aboutHero}>
          <div>
            <h1>
              你的博客，
              <br />自带<span>私人书架。</span>
            </h1>
            <p className={styles.lead}>
              Ink&Code
              把博客写作和私人书架放在一起。登录后导入自己的书，换台设备接着读。写博客时可以直接引用书里的划线和笔记，草稿仅自己可见。每个月，随手记、读书笔记和回答会排成一期私人月刊。本站不提供公共书库或电子书交易。
            </p>
            <Link href="/#today" className={styles.button + ' mt-7'}>
              体验今日阅读 <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className={styles.aboutArt} aria-hidden="true"></div>
        </section>
        <section className={styles.columns} aria-label="产品理念">
          <div>
            <BookOpen size={27} />
            <h2>留住一句话</h2>
            <p>给自己选几分钟。接着上次读到的地方，点一句话，写下感受。</p>
          </div>
          <div>
            <Highlighter size={27} />
            <h2>重读自己的想法</h2>
            <p>在原来的记录下方继续写。你可以按日期找回它，也能选择要导出的月刊内容。</p>
          </div>
          <div>
            <PenLine size={27} />
            <h2>把想法写成文章</h2>
            <p>用一条笔记开始写作，或把几本书的观点放在一起。每段引用都能回到出处。</p>
          </div>
        </section>
        <section className={styles.contact}>
          <div>
            <h2>一起打磨更好的阅读体验</h2>
            <p>查看服务信息，或提交私密反馈并跟进回复。</p>
          </div>
          <Link href="/merchant">
            服务信息 <ArrowUpRight size={17} />
          </Link>
          <Link href="/support">
            联系支持 <ArrowUpRight size={17} />
          </Link>
        </section>
      </div>
    </div>
  );
}
