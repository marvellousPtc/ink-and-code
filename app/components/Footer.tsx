'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from './BrandMark';

import home from './home/home.module.css';

export default function Footer({ name, filing, license }: { name: string; filing: string; license: string }) {
  const pathname = usePathname();
  if (
    pathname === '/together' ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/library') ||
    pathname.startsWith('/blog') ||
    pathname.startsWith('/developer')
  )
    return null;

  return (
    <footer className={home.footer}>
      <div className={home.footerInner}>
        <Link href="/" aria-label="Ink and Code 首页">
          <Wordmark />
        </Link>
        <div className={home.footerLinks}>
          <Link href="/pricing">版本与价格</Link>
          <Link href="/about">关于产品</Link>
          <Link href="/help">帮助中心</Link>
          <Link href="/support">联系支持</Link>
          <Link href="/refund">退款与售后</Link>
          <Link href="/privacy">隐私说明</Link>
          <Link href="/terms">使用条款</Link>
        </div>
        <small>© {new Date().getFullYear()} Ink&amp;Code</small>
      </div>
      <div className={home.seller}>
        <Link href="/merchant">{name || '服务信息'}</Link>
        {license && (
          <a target="_blank" href={license} rel="noopener noreferrer">
            营业执照
          </a>
        )}
        {filing && (
          <a target="_blank" href="https://beian.miit.gov.cn/" rel="noopener noreferrer">
            {filing}
          </a>
        )}
      </div>
    </footer>
  );
}
