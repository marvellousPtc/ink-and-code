'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import s from './documents.module.css';

export default function DocumentActions({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = panel.current!;
    const anchor = trigger.current!;
    // Use the top layer so the scrollable document tree cannot clip the actions.
    menu.showPopover();
    const rect = anchor.getBoundingClientRect();
    const top =
      rect.bottom + menu.offsetHeight + 12 <= window.innerHeight
        ? rect.bottom + 4
        : rect.top - menu.offsetHeight - 4;
    menu.style.top = Math.max(8, top) + 'px';
    menu.style.left = Math.max(8, rect.right - menu.offsetWidth) + 'px';
    menu.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });

    function dismiss(e: Event) {
      if (e.target !== menu) setOpen(false);
    }
    function outside(e: Event) {
      const target = e.target as Node;
      if (!anchor.contains(target) && !menu.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      menu.hidePopover();
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={s.more}
        title={label}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis size={18} />
      </button>
      {open && (
        <div
          id={id}
          ref={panel}
          popover="manual"
          role="group"
          aria-label={label}
          className={s.menu}
          onClick={(e) => {
            if (!(e.target as Element).closest('button')) return;
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
              trigger.current?.focus({ preventScroll: true });
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
              const next = items.indexOf(e.target as HTMLButtonElement) + (e.key === 'ArrowUp' ? -1 : 1);
              items[(next + items.length) % items.length]?.focus();
            }
          }}
        >
          {children}
        </div>
      )}
    </>
  );
}
