'use client';

import { useEffect, useState, useRef } from 'react';
import ProductStory from '../components/home/ProductStory';
import s from '../components/home/home.module.css';
import hub from './guide.module.css';

const duration = [3400, 3900, 3900, 4200];

export default function WritingDemo() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [take, setTake] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [reduced, setReduced] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setReduced(media.matches);
      if (media.matches) setPlaying(false);
    };
    queueMicrotask(sync);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => (step < 3 ? setStep(step + 1) : setPlaying(false)), duration[step]);
    return () => clearTimeout(timer);
  }, [step, playing]);
  const demo = (
    <ProductStory
      step={step}
      reduced={reduced}
      take={take}
      playing={playing}
      paused={false}
      expanded={expanded}
      onSelect={(i) => {
        setPlaying(false);
        setStep(i);
      }}
      onToggle={() => {
        if (!playing && (step === 3 || step === 0)) {
          setStep(0);
          setTake((n) => n + 1);
        }
        setPlaying(!playing);
      }}
      onExpand={() => {
        if (expanded) dialog.current?.close();
        else {
          setExpanded(true);
          dialog.current?.showModal();
        }
      }}
    />
  );
  return (
    <div className={hub.frame} ref={player}>
      {!expanded && demo}
      <dialog
        ref={dialog}
        className={s.dialog}
        aria-label="工作台演示"
        onClose={() => {
          setExpanded(false);
          requestAnimationFrame(() =>
            player.current?.querySelector<HTMLButtonElement>('[data-expand]')?.focus({ preventScroll: true }),
          );
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        {expanded && demo}
      </dialog>
    </div>
  );
}
