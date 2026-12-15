import SubmitButton from '../components/SubmitButton';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { merchantInfo } from '@/lib/merchant';
import { categories, ticketScope, submitTicket, supportMessage } from '@/lib/support';
import { isUserDeveloper } from '@/lib/admin-auth';
import site from '../components/site/site.module.css';
import s from './support.module.css';
export const metadata = { title: '联系支持 · Ink&Code' };
async function viewer() {
  const id = (await auth())?.user?.id;
  if (!id) return null;
  const account = await prisma.user.findUnique({ where: { id }, select: { isAdmin: true, bannedAt: true } });
  if (!account || account.bannedAt) return null;
  return { id, admin: account.isAdmin || (await isUserDeveloper(id)) };
}
async function send(form: FormData) {
  'use server';
  const user = await viewer();
  if (!user) redirect('/login?callbackUrl=/support');
  const id = form.get('ticket'),
    message = supportMessage(form.get('message'));
  let ok = false;
  if (typeof id === 'string') {
    if (!user.admin || !message) redirect('/support?status=error');
    const result = await prisma.supportTicket.updateMany({
      where: { id, reply: null },
      data: { reply: message, repliedAt: new Date() },
    });
    ok = result.count === 1;
  } else {
    ok = await prisma.$transaction((tx) => submitTicket(tx, user.id, String(form.get('category')), message), {
      isolationLevel: 'Serializable',
    });
  }
  revalidatePath('/support');
  redirect('/support?status=' + (ok ? 'sent' : 'error'));
}
export default async function Support({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const user = await viewer(),
    seller = merchantInfo();
  const { status, page } = await searchParams;
  const n = Math.max(1, Math.min(10000, Number.parseInt(page || '1') || 1));
  const tickets = user
    ? await prisma.supportTicket.findMany({
        where: ticketScope(user.id, user.admin),
        orderBy: { createdAt: 'desc' },
        skip: (n - 1) * 10,
        take: 11,
      })
    : [];
  return (
    <div className={site.surface}>
      <div className={site.narrow}>
        <h1>
          联系<span>支持</span>
        </h1>
        <p className={site.lead}>
          遇到问题、需要处理个人数据或反馈侵权内容，请说明所在页面和具体情况。请勿提交证件、密码、验证码或私人原文。
        </p>
        <div className={s.links}>
          {seller.email && <a href={'mailto:' + seller.email}>{seller.email}</a>}
          {seller.phone && <a href={'tel:' + seller.phone}>{seller.phone}</a>}
          <Link href="/help">使用帮助</Link>
          <Link href="/refund">退款与售后</Link>
          <Link href="/merchant">服务信息</Link>
        </div>
        {user ? (
          <>
            {status === 'sent' && <p role="status">已提交，可在下方查看记录。</p>}
            {status === 'error' && (
              <p role="alert">未能提交，请检查内容或稍后重试。每个账号每小时可提交 5 条问题。</p>
            )}
            <form className={s.form} action={send}>
              <label>
                问题类型
                <select name="category">
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                问题描述
                <textarea
                  name="message"
                  rows={4}
                  maxLength={1500}
                  required
                  placeholder="在什么页面，操作后出现了什么情况？"
                />
              </label>
              <SubmitButton className={site.button}>提交私密反馈</SubmitButton>
            </form>
            <h2>{user.admin ? '管理反馈' : '我的反馈'}</h2>
            {!tickets.length && <p>暂无记录</p>}
            {tickets.slice(0, 10).map((t) => (
              <article key={t.id} className={s.ticket}>
                <h3>
                  {t.category} · {t.createdAt.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}
                </h3>
                <p>{t.message}</p>
                {t.reply ? (
                  <div>
                    <strong>客服回复</strong>
                    <p>{t.reply}</p>
                  </div>
                ) : user.admin ? (
                  <form action={send} className={s.form}>
                    <input type="hidden" name="ticket" value={t.id} />
                    <textarea name="message" required maxLength={1500} aria-label="给提交人的回复" />
                    <SubmitButton className={site.button}>回复提交人</SubmitButton>
                  </form>
                ) : (
                  <small>等待回复</small>
                )}
              </article>
            ))}
            <div className={s.links}>
              {n > 1 && <Link href={'/support?page=' + (n - 1)}>上一页</Link>}
              {tickets.length > 10 && <Link href={'/support?page=' + (n + 1)}>下一页</Link>}
            </div>
          </>
        ) : (
          <section className={s.ticket}>
            <h2>站内私密反馈</h2>
            <p>
              用遇到问题的账号登录，提交反馈并在本页查看回复。反馈仅提交人和有权限的管理人员可见。
            </p>
            <Link className={site.button} href="/login?callbackUrl=/support">
              登录提交反馈
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
