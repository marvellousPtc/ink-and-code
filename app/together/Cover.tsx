import { useEffect, useRef } from 'react';
import { ArrowRight, BookOpen, Heart, Smartphone, UserRound, UsersRound } from 'lucide-react';
import Scene from './Scene';
import styles from './cover.module.css';

export type ReadingMode = 'invite' | 'pass' | 'solo';
function Covers() {
  return (
    <div className={styles.books}>
      <div className={styles.half}>
        <div aria-hidden="true">
          <Scene scene="station" />
        </div>
        <span>
          <UserRound size={17} />
          你读上篇
        </span>
        <p>
          等有空，
          <br />
          聚一聚。
        </p>
        <small>
          北站 <time>19:07</time>
        </small>
      </div>
      <div className={styles.half}>
        <div aria-hidden="true">
          <Scene scene="street" />
        </div>
        <span>
          <UserRound size={17} />
          朋友读下篇
        </span>
        <p>
          这周六，
          <br />
          我有空。
        </p>
        <small>
          书店 <time>19:07</time>
        </small>
      </div>
      <svg aria-hidden="true" viewBox="0 0 500 110" fill="none" className={styles.flight}>
        <path
          d="M28 78C127 34 201 117 159 88C119 53 182 40 217 48"
          stroke="#1c1d20"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 7"
        />
        <path
          d="M279 37C376 -12 434 35 479 9"
          stroke="#fff9e0"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 7"
        />
        <g className={styles.plane} stroke="#1c1d20" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M208 41L288 18L255 79L243 58L224 68L226 52Z" fill="#fff" />
          <path d="M224 68L226 52L288 18L243 58Z" fill="#c8c9c9" />
          <path d="M224 68L241 49L243 58Z" fill="#1c1d20" />
        </g>
      </svg>
    </div>
  );
}

export default function Cover({ start }: { start: (mode: ReadingMode) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  return (
    <section aria-labelledby="cover-heading" className={styles.cover} data-cover="">
      <Covers />
      <div className={styles.intro}>
        <div className={styles.kicker}>
          <UsersRound size={18} />
          双人共读
          <span />
          《下次一定》
        </div>
        <h1 id="cover-heading" ref={heading} tabIndex={-1}>
          下次，我们
          <br />
          一起<em>做什么</em>？
        </h1>
        <div className={styles.wish}>
          <div aria-hidden="true">
            <Heart />
            <Heart />
          </div>
          <p>
            <strong>一人读一页，各自选心愿。</strong>只揭晓你们都想做的事。
          </p>
        </div>
        <button className={styles.start} type="button" onClick={() => start('invite')}>
          选心愿，再发链接给朋友
          <ArrowRight size={20} />
        </button>
        <div className={styles.alternatives}>
          <button type="button" onClick={() => start('pass')}>
            <Smartphone size={17} />
            同屏轮流选
          </button>
          <button type="button" onClick={() => start('solo')}>
            <BookOpen size={17} />
            一个人试读
          </button>
        </div>
      </div>
    </section>
  );
}
