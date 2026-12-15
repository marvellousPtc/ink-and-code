import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '../components/site/site.module.css';
export const metadata: Metadata = { title: '使用条款 — Ink&Code' };
export default function TermsPage() {
  return (
    <div className={styles.surface}>
      <div className={styles.narrow}>
        <h1>使用条款</h1>
        <p className={styles.lead}>共同维护清晰、有序的阅读与创作环境。</p>
        <article className={styles.article}>
          <section>
            <h2>服务内容</h2>
            <p>
              Ink&Code
              提供今日阅读、随手记、私人月刊、博客写作、文集制作、摘录与引用追踪等功能。具体可用功能以页面展示和账号权限为准。
            </p>
          </section>
          <section>
            <h2>内容与授权</h2>
            <p>
              请仅上传和保存你拥有权利或已取得相应授权的内容，不得侵犯他人的著作权、隐私或其他合法权益。请在分享卡片或导出稿件前确认相关权利。导入的书籍仅在本人账号内阅读。本站不提供公共书库、书籍交易、外链分享或资源分发。发现侵权可通过站内支持提交相关页面、权属证明和联系方式。
            </p>
            <p>请勿上传违法内容，或利用服务实施侵权、欺诈、恶意攻击及其他妨碍正常使用的行为。</p>
          </section>
          <section>
            <h2>收费与交付</h2>
            <p>
              当前免费体验，不产生付款义务。<Link href="/pricing">版本与价格</Link>和
              <Link href="/checkout">专业版方案</Link>
              展示拟议方案。你可选择保存零元体验记录，体验期间不扣款，也不产生付费服务期。开售后仅售在线工具的使用权，按账号和所选服务期开通，不自动续费，不包含电子书或版权授权。到期后仍可查看并导出已有记录，不再新增追踪或导入新版。详见
              <Link href="/refund">退款与售后</Link>。
            </p>
          </section>
          <section>
            <h2>账号与数据</h2>
            <p>请妥善保管登录账号及相关凭据，不要在文稿或反馈中展示密钥。重要文档建议保留自己的备份。</p>
          </section>
          <section>
            <h2>收藏与导出</h2>
            <p>
              收藏链接仅保存标题和网址，访问原站时适用其服务条款。月刊收录个人记录，阅读和文稿仅展示标题。文集导出会收录所选博客正文，请确认引用及转载权限。保存或分享导出件之前，请确认内容范围及授权。访客记录只保存在当前浏览器，清理本地数据可能导致记录丢失。
            </p>
          </section>
          <section>
            <h2>问题反馈</h2>
            <p>
              发现功能问题或涉嫌侵权的内容，可通过<Link href="/support">联系支持</Link>
              提供相关页面地址与问题描述。请勿提交不必要的个人信息。
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
