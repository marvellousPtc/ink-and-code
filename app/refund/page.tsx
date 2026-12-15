import Link from 'next/link';
import { paymentStatus } from '@/lib/offers';
import s from '../components/site/site.module.css';
export const metadata = { title: '退款与售后 · Ink&Code' };
export default function Refund() {
  return (
    <div className={s.surface}>
      <div className={s.narrow}>
        <h1>退款与售后</h1>
        <p className={s.lead}>
          {paymentStatus}。查看方案和保存体验记录均不产生交易，无需退款。如果看到以本站名义要求转账的消息，请先联系支持核实。
        </p>
        <article className={s.article}>
          <section>
            <h2>开售后的退款安排</h2>
            <p>
              重复扣款、付款后无法开通或服务与购买时说明不符，请从<Link href="/support">联系支持</Link>
              提交问题。重复收取的金额或无法交付的订单，核实后原路退回。其他情形按实际履约情况、购买时约定及适用规定处理。
            </p>
          </section>
          <section>
            <h2>申请和查询</h2>
            <p>
              使用购买时的账号选择「订单与退款」，提供商户订单号、交易时间、金额和问题描述。无需提供支付密码、验证码或完整账号。可在同一页面查看处理回复。
            </p>
          </section>
          <section>
            <h2>到账和权益</h2>
            <p>
              退款到账时间以支付渠道处理进度为准。整笔退款后，该笔订单对应的付费权益终止。个人资料与笔记保留，可自行管理。
            </p>
          </section>
          <section>
            <h2>关于续费</h2>
            <p>
              计划提供单次购买，到期不自动扣款。<Link href="/checkout">查看方案</Link>
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
