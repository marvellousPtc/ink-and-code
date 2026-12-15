'use client';
import { useRef, type PointerEvent, type CSSProperties } from 'react';
import { Rotate3D } from 'lucide-react';
import s from './daily.module.css';

function Landscape() {
  return (
    <svg viewBox="0 0 1500 680" preserveAspectRatio="none" className={s.landscape} aria-hidden="true">
      <defs>
        <linearGradient id="hill-ink">
          <stop stopColor="#bd9850" stopOpacity=".04" />
          <stop offset=".43" stopColor="#b5924b" stopOpacity=".27" />
          <stop offset="1" stopColor="#b28d3f" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id="hill-fill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ddc58c" stopOpacity=".23" />
          <stop offset="1" stopColor="#faf4e8" stopOpacity=".03" />
        </linearGradient>
      </defs>
      <g stroke="url(#hill-ink)" strokeWidth=".85" fill="none">
        {Array.from({ length: 33 }, (_, i) => (
          <path
            key={i}
            d={`M-30 ${512 + i * 4} C190 ${427 + i * 7},410 ${765 - i * 2},690 ${524 + i * 4} S1060 ${707 - i * 4},1540 ${306 + i * 9}`}
          />
        ))}
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${566 + i * 2.9} C310 ${736 - i * 3},540 ${516 + i * 5},780 ${580 + i * 3} S1130 ${347 + 9 * i},1540 ${505 + i * 5}`}
          />
        ))}
      </g>
      <path fill="url(#hill-fill)" d="M0 580 Q270 688 560 591 T980 588 T1500 380V680H0Z" />
    </svg>
  );
}

export function Horizon() {
  return (
    <>
      <Landscape />
      <div className={s.stars} aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <span
            key={i}
            style={{
              left: 4 + ((i * 47) % 92) + '%',
              top: 6 + ((i * 31) % 86) + '%',
              animationDelay: (i % 7) * -0.7 + 's',
              fontSize: (i % 4 === 0 ? 16 : 8) + 'px',
            }}
          >
            {i % 4 === 0 ? '✦' : '•'}
          </span>
        ))}
      </div>
    </>
  );
}

type Props = { turns: number; flip: (direction: number) => void; open: () => void };
export default function Cover({ turns, flip, open }: Props) {
  const back = turns % 2 !== 0;
  const start = useRef<number | null>(null);
  function move(node: HTMLButtonElement, delta: number) {
    node.dataset.drag = String(!!delta);
    node.style.setProperty('--drag', delta + 'deg');
  }
  const dragged = useRef(false);
  const finish = (e: PointerEvent<HTMLButtonElement>) => {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    dragged.current = Math.abs(dx) > 6;
    start.current = null;
    move(e.currentTarget, 0);
    if (Math.abs(dx) > 35) flip(Math.sign(dx));
  };
  function reset(e: PointerEvent<HTMLButtonElement>) {
    start.current = null;
    move(e.currentTarget, 0);
  }
  return (
    <div className={s.stage}>
      <div className={s.orbit} aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className={s.shadow} />
      <button
        className={s.bookButton}
        aria-label={back ? '打开我写下的自己' : '打开我读过的世界'}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          start.current = e.clientX;
          dragged.current = false;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (start.current !== null)
            move(e.currentTarget, Math.max(-80, Math.min(80, (e.clientX - start.current) * 0.58)));
          else if (e.pointerType === 'mouse') {
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty('--dx', ((e.clientX - r.left) / r.width - 0.5) * 13 + 'deg');
            e.currentTarget.style.setProperty('--dy', (0.5 - (e.clientY - r.top) / r.height) * 9 + 'deg');
          }
        }}
        onPointerLeave={(e) => {
          e.currentTarget.style.setProperty('--dx', '0deg');
          e.currentTarget.style.setProperty('--dy', '0deg');
        }}
        onPointerUp={finish}
        onPointerCancel={reset}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            if (!e.repeat) flip(e.key === 'ArrowRight' ? 1 : -1);
          }
        }}
        onClick={(e) => {
          if (!e.detail || !dragged.current) open();
        }}
      >
        <span className={s.book} data-back={back} style={{ '--angle': turns * 180 + 'deg' } as CSSProperties}>
          <span className={s.spine} />
          <span className={s.pages} />
          <span className={s.bottom} />
          <span className={s.top} />
          <span className={s.ribbon} />
          {['我读过的世界', '我写下的自己'].map((title, i) => (
            <span aria-hidden="true" key={title} className={s.face} data-reverse={!!i}>
              <span className={s.border} />
              <span className={s.stamp}>
                INK <i>&amp;</i> CODE
              </span>
              <strong>{title}</strong>
              <span className={s.en}>{i ? 'The Life I Write' : 'The World I Read'}</span>
              <span className={s.fleur}>✧</span>
              <span className={s.gloss} />
            </span>
          ))}
        </span>
      </button>
      <button className={s.flip} onClick={() => flip(1)}>
        <Rotate3D size={18} strokeWidth={1.5} /> 翻到{back ? '正' : '背'}面 <span /> 拖动旋转
      </button>
    </div>
  );
}
