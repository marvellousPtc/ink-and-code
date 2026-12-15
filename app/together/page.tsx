import type { Metadata } from 'next';
import Together from './Together';

export const metadata: Metadata = {
  title: '双人共读 · 不约而同 — Ink&Code',
  description: '和朋友一人读一页《下次一定》，各自选想一起做的事。只揭晓共同心愿，送你一句可以直接用的邀约。',
  referrer: 'no-referrer',
};
export default function TogetherPage() {
  return <Together />;
}
