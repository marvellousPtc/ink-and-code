'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import Image from 'next/image';
import { LifeBuoy, LogOut, LayoutDashboard, User, Shield, BookOpen, Settings } from 'lucide-react';

interface UserMenuProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export default function UserMenu({ user }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [canAccessAdmin, setCanAccessAdmin] = useState(false); // 是否可以访问管理后台（开发者或管理者）
  const [isDeveloper, setIsDeveloper] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function outside(event: Event) {
      if (!menuRef.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        menuRef.current?.querySelector('button')?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', keydown);
    };
  }, [isOpen]);

  // 检查是否是开发者或管理者
  useEffect(() => {
    if (!isOpen || canAccessAdmin) return;
    const controller = new AbortController();
    const fetchUserInfo = async () => {
      try {
        const adminRes = await fetch('/api/admin/verify', { signal: controller.signal, cache: 'no-store' });
        const adminData = await adminRes.json();
        if (adminData.code === 200 && adminData.data?.authorized) {
          setCanAccessAdmin(true);
          setIsDeveloper(adminData.data.isDeveloper === true);
        }
      } catch {
        // 忽略错误
      }
    };
    fetchUserInfo();
    return () => controller.abort();
  }, [isOpen, canAccessAdmin]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        aria-label="账号菜单"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1 rounded-full hover:bg-card-border/40 transition-colors cursor-pointer"
      >
        {user.image ? (
          <Image
            unoptimized
            height={32}
            width={32}
            referrerPolicy="no-referrer"
            src={user.image}
            alt={user.name || 'User'}
            className="w-8 h-8 rounded-full ring-2 ring-card-border hover:ring-primary/50 transition-all cursor-pointer"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center ring-2 ring-card-border hover:ring-primary/50 transition-all cursor-pointer">
            <User className="w-4 h-4 text-primary" />
          </div>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-52 max-w-[65vw] bg-card/95 backdrop-blur-xl border border-card-border rounded-2xl shadow-xl max-h-[calc(100dvh-90px)] overflow-auto animate-in fade-in slide-in-from-top-2 duration-200 z-50">
          {/* 用户信息 */}
          <div className="px-4 py-3 border-b border-card-border/60">
            <p className="text-sm font-semibold truncate">{user.name || '用户'}</p>
            <p className="text-xs text-muted truncate">{user.email}</p>
          </div>

          {/* 菜单项 */}
          <div className="py-2">
            <Link
              href="/library"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted hover:text-foreground hover:bg-card-border/40 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>私人书架</span>
            </Link>
            <Link
              href="/admin"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted hover:text-foreground hover:bg-card-border/40 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>博客工作台</span>
            </Link>
            <Link
              href="/admin/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted hover:text-foreground hover:bg-card-border/40 transition-colors"
            >
              <Settings className="w-4 h-4" />
              <span>账号设置</span>
            </Link>
            <Link
              className="flex gap-3 items-center px-4 py-2.5 text-sm text-muted hover:text-foreground hover:bg-card-border/40"
              href="/support"
              onClick={() => setIsOpen(false)}
            >
              <LifeBuoy size={16} /> {canAccessAdmin ? '管理反馈' : '联系支持'}
            </Link>
            {canAccessAdmin && (
              <Link
                href="/developer"
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                  isDeveloper ? 'text-primary hover:bg-primary/10' : 'text-purple-500 hover:bg-purple-500/10'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>{isDeveloper ? '开发者后台' : '管理后台'}</span>
              </Link>
            )}
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>退出登录</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
