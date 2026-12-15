import type { CSSProperties } from 'react';
import { bindings, type Front } from '@/lib/collections/types';
import s from './collection.module.css';

export default function Binding({ front }: { front: Front }) {
  const theme = bindings[front.binding] || bindings.navy;
  return (
    <div
      className={s.jacket}
      aria-hidden="true"
      style={{ '--cloth': theme.ink, '--sky': theme.sky, '--foil': theme.foil } as CSSProperties}
    >
      <div>
        <span>INK &amp; CODE</span>
        <strong data-long={front.title.length > 10}>{front.title || '未命名文集'}</strong>
        <svg viewBox="0 0 240 107" fill="none" aria-hidden="true">
          <circle cx="163" cy="19" r="12" fill="currentColor" />
          {Array.from({ length: 13 }, (_, n) => (
            <path
              key={n}
              d={
                'M-10 ' +
                (39 + n * 4) +
                ' Q 71 ' +
                (103 + n * 3) +
                ' 128 ' +
                (56 + n * 3) +
                'T 260 ' +
                (61 + n * 3)
              }
              stroke="currentColor"
              strokeWidth=".65"
              opacity={0.8 - n * 0.035}
            />
          ))}
        </svg>
        <em>{front.author}</em>
      </div>
    </div>
  );
}
