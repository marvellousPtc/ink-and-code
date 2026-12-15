'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, Copy, RotateCcw } from 'lucide-react';
import { sharedWishes } from '@/lib/together';
import { stories } from '@/lib/story';
import { activities } from '@/app/together/activities';
import s from './trial.module.css';

// The person on the second page is fictional. The preview never opens a room.
const options = activities.filter(({ name }) =>
  ['约顿饭', '逛书店', '喝咖啡', '散散步', '看电影', '看日落'].includes(name),
);
const partner = options.reduce(
  (mask, { name, bit }) => (['逛书店', '喝咖啡', '看日落'].includes(name) ? mask | bit : mask),
  0,
);

function Invitation({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  return (
    <div className={s.invite}>
      <p>{text}</p>
      <button type="button" onClick={copy} aria-live="polite">
        {state === 'copied' ? <Check size={16} /> : <Copy size={16} />}
        {state === 'copied' ? '已复制' : state === 'manual' ? '请选中文字复制' : '复制这句话'}
      </button>
    </div>
  );
}

export default function WishTrial() {
  const [mask, setMask] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selected, setSelected] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const spread = useRef<HTMLElement>(null);
  const page = stories[revealed ? 1 : 0];
  const shared = sharedWishes(mask, partner);
  const matches = options.filter(({ bit }) => shared & bit);
  const message = matches[selected]?.invite ?? '读到那句“等有空，聚一聚”，忽然想起了你。你最近过得怎么样？';

  function turnPage() {
    if (revealed) {
      setMask(0);
      setSelected(0);
    }
    setRevealed(!revealed);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      const bounds = spread.current?.getBoundingClientRect();
      if (bounds && (bounds.top < 60 || bounds.bottom > window.innerHeight)) {
        spread.current?.scrollIntoView({ block: 'start' });
      }
    });
  }

  return (
    <section ref={spread} id="together" className={s.trial} tabIndex={-1} aria-label="免登录试读《下次一定》">
      <div className={s.spread}>
        <article className={s.page} data-revealed={revealed} key={page.title}>
          <div>
            <span>{revealed ? '下篇 · 书店' : '上篇 · 北站'}</span>
            <time>19:07</time>
          </div>
          <h2>{page.title}</h2>
          <p>
            {page.paragraphs.map((line) => (
              <span key={line}>{line}</span>
            ))}
            <span>{page.message}</span>
          </p>
        </article>
        <div className={s.panel}>
          <div className={s.label}>
            单人试读
            <span />
            《下次一定》
          </div>
          <h2 ref={heading} tabIndex={-1}>
            {!revealed
              ? '周六，想一起做什么？'
              : matches.length > 1
                ? '你们有 ' + matches.length + ' 个共同心愿'
                : matches.length
                  ? '你们都想' + matches[0].name
                  : '这次没有选中同一件事'}
          </h2>
          {!revealed ? (
            <>
              <p>故事里的朋友已选好心愿。可多选，不会发出邀请。</p>
              <div className={s.options} role="group" aria-label="选择心愿，可多选">
                {options.map(({ Icon, name, bit }) => (
                  <button
                    type="button"
                    key={bit}
                    aria-pressed={!!(mask & bit)}
                    onClick={() => setMask((value) => value ^ bit)}
                  >
                    <Icon size={24} strokeWidth={1.65} />
                    {name}
                    {!!(mask & bit) && <Check size={14} strokeWidth={3} />}
                  </button>
                ))}
              </div>
              <div className={s.actions}>
                <button type="button" disabled={!mask} onClick={turnPage} className={s.primary}>
                  揭晓共同心愿 <ArrowRight size={17} />
                </button>
                <Link href="/together">
                  和朋友共读
                  <ArrowUpRight size={16} />
                </Link>
              </div>
            </>
          ) : (
            <>
              {matches.length > 1 ? (
                <div className={s.matches} role="group" aria-label="选择心愿查看邀约">
                  {matches.map(({ name, bit }, index) => (
                    <button
                      key={bit}
                      type="button"
                      aria-pressed={selected === index}
                      onClick={() => setSelected(index)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              ) : (
                <p>{matches.length ? '把这份默契，变成一次见面。' : '彼此的选择仍然保密。先聊聊近况吧。'}</p>
              )}
              <Invitation key={message} text={message} />
              <div className={s.actions}>
                <Link className={s.primary} href="/together">
                  邀请朋友共读 <ArrowUpRight size={17} />
                </Link>
                <button type="button" onClick={turnPage}>
                  <RotateCcw size={15} />
                  再试一次
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
