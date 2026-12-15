import Link from 'next/link';
import { merchantInfo } from '@/lib/merchant';
import { paymentStatus } from '@/lib/offers';
import s from '../components/site/site.module.css';
export const metadata = { title: '服务信息 · Ink&Code' };
export default function Merchant() {
  const m = merchantInfo();
  return (
    <div className={s.surface}>
      <div className={s.narrow}>
        <h1>服务信息</h1>
        <p className={s.lead}>
          Ink&Code 提供个人阅读、私人月刊、写作和引用追踪等在线软件服务。本站目前免费使用，{paymentStatus}。
        </p>
        <article className={s.article}>
          {(m.name || m.license || m.filing) && (
            <section>
              <h2>网站公示</h2>
              {m.name && <p>运营主体　{m.name}</p>}
              {m.license && (
                <p>
                  <a href={m.license} target="_blank" rel="noopener noreferrer">
                    查看营业执照信息 ↗
                  </a>
                </p>
              )}
              {m.filing && (
                <p>
                  <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
                    {m.filing}
                  </a>
                </p>
              )}
            </section>
          )}
          <section>
            <h2>问题反馈与投诉</h2>
            {m.email && (
              <p>
                邮箱　<a href={'mailto:' + m.email}>{m.email}</a>
              </p>
            )}
            {m.phone && (
              <p>
                电话　<a href={'tel:' + m.phone}>{m.phone}</a>
              </p>
            )}
            <p>
              <Link href="/support">联系支持</Link>
              ，提交使用问题、隐私请求或侵权线索。请注明相关页面与问题描述。
            </p>
          </section>
          <section>
            <h2>服务与交易说明</h2>
            <p>
              <Link href="/pricing">版本与价格</Link>　<Link href="/refund">退款与售后</Link>　
              <Link href="/terms">使用条款</Link>　<Link href="/privacy">隐私说明</Link>
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
