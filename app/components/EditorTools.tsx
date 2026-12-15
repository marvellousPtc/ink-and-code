'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function EditorTools({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = rail.current!;
    const buttons = el.firstElementChild!;
    function measure() {
      const start = el.scrollLeft <= 1;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(buttons);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, []);
  function step(direction: number) {
    const el = rail.current!;
    el.scrollBy({
      left: direction * Math.max(80, el.clientWidth - 104),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  return (
    <div className="editorTools" role="group" aria-label="排版工具">
      <div className="editorToolsRail" ref={rail}>
        <div className="flex w-max items-center gap-1 px-2 py-1.5">{children}</div>
      </div>
      {!edges.start && (
        <button
          type="button"
          data-prev=""
          aria-label="向左查看更多排版工具"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => step(-1)}
        >
          <ChevronLeft size={18} />
        </button>
      )}
      {!edges.end && (
        <button
          type="button"
          aria-label="向右查看更多排版工具"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => step(1)}
        >
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  );
}
