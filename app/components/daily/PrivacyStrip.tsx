'use client';
import Link from 'next/link';
import { BookOpen, Cloud, ShieldCheck, ChevronDown, Bookmark, PenLine, ArrowUpRight } from 'lucide-react';
import s from './privacy.module.css';
export function PrivacyStrip() {
  return (
    <section className={s.strip} aria-label="阅读隐私">
      <details className={s.details}>
        <summary>
          <div className={s.badge}>
            <ShieldCheck size={23} />
          </div>
          <div className={s.head}>
            <strong>书架和文集，仅自己可见</strong>
          </div>
          <span className={s.diagram} aria-hidden="true">
            <BookOpen size={23} />
            <i>
              <b />
              <b />
              <b />
            </i>
            <Cloud size={23} />
          </span>
          <span className={s.more}>
            了解隐私 <ChevronDown size={15} />
          </span>
        </summary>
        <div className={s.expanded}>
          <div>
            <BookOpen />
            <h3>资料存入私人书架</h3>
            <p>服务器按账号保存 PDF 原件、EPUB 章节及支持的样式和插图，其他格式只保存正文。其他用户看不到书名和正文，也没有公开分享链接。</p>
          </div>
          <div>
            <Bookmark />
            <h3>换设备，接着读</h3>
            <p>联网阅读时自动保存位置。使用同一账号重新打开，文字从上次的位置继续，PDF 回到上次的页码。</p>
          </div>
          <div>
            <PenLine />
            <h3>随时整理和删除</h3>
            <p>删除图书时，会一并清除进度、书签和相关划线。独立草稿和引用追踪版本需要分别删除。</p>
          </div>
        </div>
        <div className={s.bottom}>
          <span>访客记录仅存本机。请仅导入有权使用的内容。</span>
          <Link href="/privacy#books">
            查看存储与删除说明 <ArrowUpRight size={15} />
          </Link>
        </div>
      </details>
    </section>
  );
}
