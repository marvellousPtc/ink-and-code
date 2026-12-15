import Link from 'next/link';
import { ArrowRight, BookOpen, Check, GitCompareArrows, LockKeyhole } from 'lucide-react';
import { freeFeatures, paymentStatus, proFeatures } from '@/lib/offers';
import site from '../components/site/site.module.css';
import s from './pricing.module.css';

export const metadata = {
  title: '版本与价格 · Ink&Code',
  description: `日常阅读、写作与月刊导出免费，引用追踪专业版可免费体验。${paymentStatus}。`,
};
export default function PricingPage() {
  return (
    <div className={site.surface}>
      <div className={s.wrap}>
        <h1>
          免费读写，<span>按需追踪</span>
        </h1>
        <p className={s.intro}>
          <LockKeyhole size={15} aria-hidden="true" />
          <strong>{paymentStatus}</strong>
          <span>无需绑定支付方式，体验结束不会自动扣费。</span>
        </p>
        <div className={s.plans}>
          <article>
            <h2>
              <BookOpen size={22} />
              个人版
            </h2>
            <p>
              <strong>免费</strong>无需登录即可阅读和记录
            </p>
            <ul>
              {freeFeatures.map((t) => (
                <li key={t}>
                  <Check size={17} />
                  {t}
                </li>
              ))}
            </ul>
            <Link href="/#today">
              开始今日阅读 <ArrowRight size={17} />
            </Link>
          </article>
          <article>
            <h2>
              <GitCompareArrows size={22} />
              引用追踪专业版
            </h2>
            <p>
              <strong>免费体验</strong>登录后可用
            </p>
            <ul>
              {proFeatures.map((t) => (
                <li key={t}>
                  <Check size={17} />
                  {t}
                </li>
              ))}
            </ul>
            <Link href="/library/changes">
              体验引用追踪 <ArrowRight size={17} />
            </Link>
          </article>
        </div>
        <div className={s.links}>
          <Link href="/checkout">查看专业版方案</Link>
          <Link href="/merchant">服务方信息</Link>
          <Link href="/refund">退款说明</Link>
          <Link href="/support">联系支持</Link>
        </div>
        <section className={s.faq}>
          <h2>需要付费才能保存阅读记录吗？</h2>
          <p>
            不需要。访客可以免登录体验，记录保存在本机浏览器。登录后使用个人书架和跨设备同步，访客数据不会自动转入账号。
          </p>
          <h2>专业版适合什么情况？</h2>
          <p>
            手册出了新版，之前写下的教程可能要跟着改。建立原版，导入新版，工作台会列出待复核的划线和关联稿件。你决定采用哪个版本作为下次比对的依据，原稿由你修改。
          </p>
          <h2>能识别哪些资料和稿件？</h2>
          <p>
            支持粘贴正文、TXT、Markdown、HTML 和文字版 EPUB。每份不超过 8 MB、50 万字、200
            条引用，单条划线不超过 6000 字。暂不直接比对 PDF
            或扫描件。仅通过笔记链接关联稿件，手工复制的无链接段落无法识别。
          </p>
          <h2>摘录写作里的「核对新版」也要付费吗？</h2>
          <p>
            <Link href="/clips">摘录写作</Link>
            可免费对照当次引句并制作卡片。工作台可跨版本管理个人资料、定位受影响的关联稿件并记录判断。
          </p>
        </section>
      </div>
    </div>
  );
}
