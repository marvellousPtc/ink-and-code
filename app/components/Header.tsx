'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { ArrowUpRight, CircleHelp, Menu, Search } from 'lucide-react';
import { Wordmark } from './BrandMark';
import UserMenu from './UserMenu';
import ThemeCustomizer from './ThemeCustomizer';
import QuickNavigation, { mainDestinations } from './QuickNavigation';
import s from './navigation.module.css';

function currentSection(path: string) {
  if (path.startsWith('/library')) return '/library';
  if (path.startsWith('/admin') || path === '/clips') return '/admin';
  if (path === '/checkout') return '/pricing';
  return path;
}

export default function Header() {
  const path = usePathname();
  if (path.startsWith('/library/read/') || path === '/together') return null;
  return <Navigation key={path} path={path} />;
}

function Navigation({ path }: { path: string }) {
  const { data } = useSession();
  const [active, setActive] = useState(currentSection(path));
  const [atTop, setAtTop] = useState(path === '/');
  const [menu, setMenu] = useState<'search' | 'menu' | null>(null);
  const [callback, setCallback] = useState(path);
  useEffect(() => {
    const update = () => setCallback(location.pathname + location.search + location.hash);
    const shortcut = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.isComposing || e.altKey || e.shiftKey)
        return;
      if (
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      )
        return;
      e.preventDefault();
      setMenu('search');
    };
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('keydown', shortcut);
      window.removeEventListener('hashchange', update);
    };
  }, [path]);
  useEffect(() => {
    if (path !== '/') return;
    let frame = 0;
    function measure() {
      frame = 0;
      setAtTop(window.scrollY < 16);
      const mine = document.getElementById('mine');
      const today = document.getElementById('today');
      const line = Math.min(window.innerHeight * 0.42, 310);
      const section =
        mine && mine.getBoundingClientRect().top <= line
          ? '/#mine'
          : today && today.getBoundingClientRect().top <= line
            ? '/#today'
            : '/';
      setActive(section);
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('hashchange', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('hashchange', schedule);
    };
  }, [path]);
  return (
    <>
      <header className={s.header} data-top={atTop}>
        <nav className={s.nav} aria-label="主导航">
          <Link
            className={s.brand}
            href="/"
            aria-label="Ink and Code 首页"
            onNavigate={(e) => {
              if (path === '/') {
                e.preventDefault();
                window.history.replaceState(null, '', '/');
                setCallback('/');
                window.scrollTo({
                  top: 0,
                  behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                });
              }
            }}
          >
            <Wordmark />
          </Link>
          <div className={s.primary}>
            {mainDestinations.map(({ href, label }) => (
              <Link
                key={href}
                aria-current={active === href ? 'page' : undefined}
                href={path === '/' && href.startsWith('/#') ? href.slice(1) : href}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className={s.actions}>
            <Link
              className={s.pricing}
              href="/pricing"
              aria-current={active === '/pricing' ? 'page' : undefined}
            >
              版本与价格
            </Link>
            <button
              type="button"
              className={s.search}
              aria-label="搜索与快捷导航"
              title="搜索与快捷导航 (⌘ K / Ctrl K)"
              aria-haspopup="dialog"
              aria-keyshortcuts="Control+k Meta+k"
              onClick={() => setMenu('search')}
            >
              <Search size={19} />
            </button>
            <Link
              className={s.help}
              href="/help"
              title="帮助中心"
              aria-label="帮助中心"
              aria-current={active === '/help' ? 'page' : undefined}
            >
              <CircleHelp size={19} />
            </Link>
            <ThemeCustomizer />
            {data?.user ? (
              <UserMenu user={data.user} />
            ) : path === '/login' ? (
              <Link className={s.login} href="/#today">
                试读 <ArrowUpRight size={15} />
              </Link>
            ) : (
              <Link
                className={s.login}
                href={callback === '/' ? '/login' : '/login?callbackUrl=' + encodeURIComponent(callback)}
              >
                登录 <ArrowUpRight size={15} />
              </Link>
            )}
            <button
              type="button"
              className={s.menuButton}
              aria-haspopup="dialog"
              aria-expanded={menu === 'menu'}
              aria-label="打开导航菜单"
              onClick={() => setMenu('menu')}
            >
              <Menu size={22} />
            </button>
          </div>
        </nav>
      </header>
      {menu && (
        <QuickNavigation
          key={data?.user?.id || 'guest'}
          active={active}
          search={menu === 'search'}
          userId={data?.user?.id}
          close={() => setMenu(null)}
        />
      )}
    </>
  );
}
