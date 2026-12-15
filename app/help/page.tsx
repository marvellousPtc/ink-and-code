import type { Metadata } from 'next';
import Link from 'next/link';
import { GitCompareArrows, PenLine, ArrowRight } from 'lucide-react';
import ClippingDesk from '../components/home/ClippingDesk';
import { auth } from '@/lib/auth';
import HelpCenter from './HelpCenter';
import Replay from '../components/Replay';
import WritingDemo from './WritingDemo';
import hub from './guide.module.css';
import styles from '../components/site/site.module.css';

export const metadata: Metadata = { title: '帮助中心 — Ink&Code' };
const demos = [
  ['writing', '阅读到写作'],
  ['replay', '观点回放'],
  ['tracking', '摘录写作'],
] as const;
export default async function HelpPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  const session = demo === 'tracking' ? await auth() : null;
  const active = demos.find(([key]) => key === demo)?.[0];
  return (
    <HelpCenter>
      <div className={styles.helpGrid + ' ' + hub.guides}>
        <section className={styles.helpCard}>
          <GitCompareArrows size={28} />
          <h2>只有几分钟？</h2>
          <p>打开今日阅读，选一段时间。从上次停下的那一页继续。</p>
          <Link href="/#today">
            开始阅读 <ArrowRight size={16} />
          </Link>
        </section>
        <section className={styles.helpCard}>
          <PenLine size={28} />
          <h2>想读自己的书？</h2>
          <p>登录后上传自己的书，换台设备继续阅读。</p>
          <Link href="/library?upload=book">
            导入资料 <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <section id="demo" className={hub.demo} aria-label="功能演示">
        <div className={hub.row}>
          <h2>互动演示</h2>
          <div>
            {demos.map(([key, label]) => (
              <Link
                href={key === active ? '/help#demo' : '/help?demo=' + key + '#demo'}
                key={key}
                aria-current={key === active ? 'true' : undefined}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
        {active === 'writing' ? (
          <WritingDemo />
        ) : active === 'replay' ? (
          <div className={hub.replay}>
            <Replay />
          </div>
        ) : active === 'tracking' ? (
          <ClippingDesk userId={session?.user?.id} />
        ) : null}
      </section>
    </HelpCenter>
  );
}
