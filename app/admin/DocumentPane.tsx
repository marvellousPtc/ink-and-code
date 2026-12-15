'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type PointerEvent,
} from 'react';
import s from './writing.module.css';

const DEFAULT_WIDTH = 270;
const MIN_WIDTH = 224;
const MAX_WIDTH = 520;
const EDITOR_MIN = 448;
const WIDTH_KEY = 'ink:writing:document-pane-width';

function clamp(width: number, limit: number) {
  return Math.max(MIN_WIDTH, Math.min(Math.round(width), limit));
}

function readWidth() {
  try {
    const value = Number(localStorage.getItem(WIDTH_KEY));
    if (Number.isInteger(value) && value >= MIN_WIDTH && value <= MAX_WIDTH) return value;
  } catch {
    // Resizing still works in browsers without storage.
  }
  return DEFAULT_WIDTH;
}

type Drag = { pointerId: number; startX: number; startWidth: number };

export default function DocumentPane({ open, children }: { open: boolean | null; children: ReactNode }) {
  const pane = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const [preference, setPreference] = useState<number | null>(null);
  const [limit, setLimit] = useState(MAX_WIDTH);
  const [preview, setPreview] = useState<number | null>(null);
  const width = clamp(preview ?? preference ?? DEFAULT_WIDTH, limit);

  useLayoutEffect(() => {
    const desk = pane.current!.parentElement!;
    const initial = readWidth();
    const observer = new ResizeObserver(([entry]) => {
      setPreference((current) => current ?? initial);
      setLimit(clamp(entry.contentRect.width - EDITOR_MIN, MAX_WIDTH));
    });
    observer.observe(desk);
    return () => observer.disconnect();
  }, []);

  function cancel() {
    drag.current = null;
    setPreview(null);
  }

  function commit(value: number) {
    const next = clamp(value, limit);
    cancel();
    setPreference(next);
    try {
      localStorage.setItem(WIDTH_KEY, String(next));
    } catch {
      // Keep the in-memory preference for the current session.
    }
  }

  function resize(event: PointerEvent<HTMLDivElement>, finish: boolean) {
    const origin = drag.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const next = clamp(origin.startWidth + event.clientX - origin.startX, limit);
    if (!finish) setPreview(next);
    else if (next === origin.startWidth) cancel();
    else commit(next);
  }

  return (
    <aside
      ref={pane}
      data-open={open ?? 'auto'}
      style={{ '--document-width': width + 'px' } as CSSProperties}
    >
      <div className={s.documents} id="writing-documents">
        {children}
      </div>
      <div
        role="separator"
        aria-label="调整文档栏宽度"
        aria-controls="writing-documents"
        aria-orientation="vertical"
        aria-valuenow={width}
        aria-valuetext={width + ' 像素'}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={limit}
        title="左右拖动调整文档栏宽度，双击恢复默认宽度"
        tabIndex={0}
        className={s.divider}
        data-dragging={preview !== null}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { pointerId: e.pointerId, startX: e.clientX, startWidth: width };
          setPreview(width);
        }}
        onPointerMove={(e) => resize(e, false)}
        onPointerUp={(e) => resize(e, true)}
        onLostPointerCapture={cancel}
        onPointerCancel={cancel}
        onDoubleClick={() => commit(DEFAULT_WIDTH)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 10;
          switch (e.key) {
            case 'ArrowLeft':
              commit(width - step);
              break;
            case 'ArrowRight':
              commit(width + step);
              break;
            case 'Home':
              commit(MIN_WIDTH);
              break;
            case 'End':
              commit(limit);
              break;
            case 'Enter':
              commit(DEFAULT_WIDTH);
              break;
            default:
              return;
          }
          e.preventDefault();
        }}
      />
    </aside>
  );
}
