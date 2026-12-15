import SubmitButton from '../components/SubmitButton';
import { auth, signIn } from '@/lib/auth';
import { paymentStatus } from '@/lib/offers';
import { redirect } from 'next/navigation';
import { Github, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import styles from '../components/site/site.module.css';

export const metadata = { title: '登录 · Ink&Code' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  const { callbackUrl } = await searchParams;

  // 允许的回调路径（防止 open redirect）
  const safeCallbackUrl =
    typeof callbackUrl === 'string' &&
    /^\/(?![\\/])/.test(callbackUrl) &&
    !/[\x00-\x1f]/.test(callbackUrl) &&
    !callbackUrl.startsWith('/login')
      ? callbackUrl
      : '/';

  const makingBook = safeCallbackUrl === '/admin?bind=1';
  const tracking = safeCallbackUrl.startsWith('/library/changes');
  const preview = safeCallbackUrl.startsWith('/checkout');
  const blog = safeCallbackUrl === '/admin' || safeCallbackUrl.startsWith('/admin?draft=');
  const clips =
    safeCallbackUrl.startsWith('/?resume=clips') || safeCallbackUrl.startsWith('/clips?resume=clips');
  const resuming =
    safeCallbackUrl.startsWith('/?resume=note&') || safeCallbackUrl.startsWith('/excerpt?resume=note&');
  const importing = safeCallbackUrl === '/library?upload=book';
  function guestAction() {
    if (resuming) return { href: safeCallbackUrl, label: '返回刚才的笔记' };
    if (clips) return { href: safeCallbackUrl, label: '返回摘录写作' };
    if (makingBook) return { href: '/#collections', label: '先翻阅一本样书' };
    if (blog) return { href: '/help?demo=writing#demo', label: '先看写作演示' };
    if (importing) return { href: '/?collect=article', label: '免登录粘贴文章到本机' };
    if (tracking) return { href: '/clips', label: '免登录试试摘录写作' };
    if (preview) return { href: safeCallbackUrl, label: '返回专业版方案' };
    if (safeCallbackUrl.startsWith('/library/notes/replay'))
      return { href: '/help?demo=replay#demo', label: '先体验观点回放' };
    return { href: '/#today', label: '免登录体验今日阅读' };
  }
  const guestLink = guestAction();

  // 如果已登录，重定向到目标页
  if (session?.user) {
    redirect(safeCallbackUrl);
  }

  return (
    <div className={`${styles.surface} ${styles.loginSurface}`}>
      <div className={styles.loginGrid}>
        <div className={styles.loginIntro}>
          <p>
            读别人的书，
            <br />写<span>自己的人生。</span>
          </p>
        </div>
        <div className={styles.loginCard}>
          <div className={styles.loginBadge}>
            <LockKeyhole size={22} />
          </div>
          <h1>
            {makingBook
              ? '登录后制作文集'
              : blog
                ? '登录后写博客'
                : clips
                  ? '登录后确认保存稿件'
                  : resuming
                    ? '登录后确认保存笔记'
                    : importing
                      ? '登录后导入资料'
                      : preview
                        ? '登录后管理体验记录'
                        : safeCallbackUrl.startsWith('/library/notes/replay')
                          ? '登录后回放观点'
                          : tracking
                            ? '免费体验引用追踪'
                            : '登录私人空间'}
          </h1>
          {blog && !makingBook && <p>草稿只在你的账号中保存，可引用私人书架里的笔记。</p>}
          {(tracking || preview) && <p>{paymentStatus}，无需绑定支付方式。</p>}
          {clips && <p>摘录与想法暂存在此标签页，返回后由你确认是否保存。</p>}
          {resuming && <p>笔记暂存在此标签页。登录后，确认保存到你的个人书架。</p>}
          <form
            action={async () => {
              'use server';
              await signIn('github', { redirectTo: safeCallbackUrl });
            }}
          >
            <SubmitButton waiting="正在前往 GitHub…" className={styles.button}>
              <Github size={21} />
              使用 GitHub 登录
            </SubmitButton>
          </form>
          <Link href={guestLink.href} className={styles.guest}>
            {guestLink.label} →
          </Link>
          <p>
            登录前，请阅读<Link href="/terms">使用条款</Link>与<Link href="/privacy">隐私说明</Link>。
          </p>
        </div>
      </div>
    </div>
  );
}
