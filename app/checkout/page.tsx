import SubmitButton from '../components/SubmitButton';
import Link from 'next/link';
import { ArrowRight, ArrowLeft, Check, ChevronDown, LockKeyhole } from 'lucide-react';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { updateTrial } from '@/lib/trial-orders';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { chooseOffer, offers, proFeatures, price, paymentStatus, product } from '@/lib/offers';
import site from '../components/site/site.module.css';
import s from './checkout.module.css';

export const metadata = {
  title: product + ' · 方案说明',
  description: paymentStatus + '。引用追踪目前可免费体验。',
};
async function manageTrial(form: FormData) {
  'use server';
  const session = await auth();
  const plan = chooseOffer(form.get('plan'));
  const url = '/checkout?plan=' + plan.id;
  if (!session?.user?.id) redirect('/login?callbackUrl=' + encodeURIComponent(url));
  const ok = await updateTrial(prisma, session.user.id, form).catch(() => false);
  revalidatePath('/checkout');
  redirect(url + (ok ? '' : '&error=1') + '#order');
}

export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; error?: string; records?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  const owner = session?.user?.id;
  const records = owner
    ? await prisma.trialOrder.findMany({
        where: { userId: owner, plan: { in: offers.map((offer) => offer.id) } },
        orderBy: { createdAt: 'desc' },
      })
    : [];
  const plan = chooseOffer(params.plan ?? records[0]?.plan);
  const order = records.find((record) => record.plan === plan.id);
  return (
    <div className={site.surface}>
      <div className={s.page}>
        <Link href="/pricing" className={s.back}>
          <ArrowLeft size={16} />
          版本与价格
        </Link>
        <div className={s.grid}>
          <section className={s.intro}>
            <h1>
              引用追踪<span>专业版</span>
            </h1>
            <p>手册或文章更新后，找出受影响的划线和稿件，逐条核对改动。</p>
            <ul>
              {proFeatures.map((feature) => (
                <li key={feature}>
                  <Check size={17} />
                  {feature}
                </li>
              ))}
            </ul>
          </section>
          <aside className={s.access}>
            <h2>
              <LockKeyhole size={20} />
              {paymentStatus}
            </h2>
            <p>登录后可免费使用引用追踪，无需绑定支付方式，不会自动扣费。</p>
            <Link className={s.cta} href="/library/changes">
              {owner ? '进入引用追踪' : '登录后免费体验'}
              <ArrowRight size={17} />
            </Link>
            <Link className={s.secondary} href="/clips">
              试试摘录写作
            </Link>
          </aside>
        </div>
        <details
          className={s.preview}
          id="order"
          open={params.records === '1' || !!params.plan || !!params.error}
        >
          <summary>
            {owner ? '拟定价格与体验记录' : '查看拟定价格'}
            <ChevronDown size={18} />
          </summary>
          <p>以下价格仅供参考，付费方案暂未开放。</p>
          <div className={s.options}>
            {offers.map((offer) => {
              const label = (
                <>
                  <span>
                    {offer.days} 天
                    {records.some((record) => record.plan === offer.id) && <small>已保存</small>}
                  </span>
                  <strong>{price(offer.fen)}</strong>
                </>
              );
              return owner ? (
                <Link
                  key={offer.id}
                  href={'/checkout?plan=' + offer.id}
                  scroll={false}
                  aria-current={offer === plan ? 'true' : undefined}
                >
                  {label}
                </Link>
              ) : (
                <div key={offer.id}>{label}</div>
              );
            })}
          </div>
          {owner && (
            <form key={plan.id} action={manageTrial} className={s.trial}>
              <input name="owner" type="hidden" value={owner} />
              <input name="plan" type="hidden" value={plan.id} />
              {params.error && <p role="alert">未能更新记录。请核对登录账号和方案后重试。</p>}
              {order ? (
                <>
                  <input name="id" type="hidden" value={order.id} />
                  <p role="status">
                    已保存 {order.days} 天方案的体验记录，没有扣款。移除记录不影响免费体验。
                  </p>
                  <dl>
                    <div>
                      <dt>记录编号</dt>
                      <dd>{order.id}</dd>
                    </div>
                    <div>
                      <dt>保存时的拟定价格</dt>
                      <dd>{price(order.listFen)}</dd>
                    </div>
                    <div>
                      <dt>保存时间</dt>
                      <dd>
                        {order.createdAt.toLocaleString('zh-CN', {
                          timeZone: 'Asia/Shanghai',
                          hour12: false,
                        })}
                        （北京时间）
                      </dd>
                    </div>
                  </dl>
                  <SubmitButton className="lineButton" name="action" value="remove" waiting="移除中…">
                    移除这条体验记录
                  </SubmitButton>
                </>
              ) : (
                <>
                  <p>你可以保存一条体验记录，方便以后查看。跳过此步也能直接使用引用追踪。</p>
                  <label>
                    <input type="checkbox" required name="agree" value="yes" />
                    我已阅读<Link href="/terms">使用条款</Link>和<Link href="/privacy">隐私说明</Link>
                    ，同意在当前账号保存 {plan.days} 天方案的体验记录。
                  </label>
                  <SubmitButton className="lineButton" name="action" value="confirm" waiting="正在保存…">
                    保存体验记录
                  </SubmitButton>
                </>
              )}
            </form>
          )}
        </details>
        <div className={s.links}>
          <Link href="/merchant">服务信息</Link>
          <Link href="/terms">使用条款</Link>
          <Link href="/privacy">隐私说明</Link>
          <Link href="/refund">退款说明</Link>
          <Link href="/support">联系支持</Link>
        </div>
      </div>
    </div>
  );
}
