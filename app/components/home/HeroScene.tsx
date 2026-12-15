'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, Pause, Play } from 'lucide-react';
import s from './film.module.css';

const scenes = [
  { start: 0, seek: 0, title: '引用溯源' },
  { start: 4.6, seek: 7.25, title: '追踪变更' },
  { start: 9.4, seek: 11.5, title: '复核稿件' },
];

function loadFilm(video: HTMLVideoElement) {
  if (video.src) return;
  const compact = matchMedia('(max-width: 760px)').matches || navigator.hardwareConcurrency <= 4;
  video.src = compact ? '/landing/trace-mobile.mp4' : '/landing/trace.mp4';
}

function play(video: HTMLVideoElement) {
  loadFilm(video);
  // Browsers in low-power mode can require a user gesture. Keep the poster and play control.
  void video.play().catch(() => {});
}

export default function HeroScene() {
  const film = useRef<HTMLVideoElement>(null);
  const preference = useRef<'auto' | 'play' | 'pause'>('auto');
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scene, setScene] = useState(0);

  useEffect(() => {
    const video = film.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let inView = false;

    function sync() {
      const shouldPlay =
        preference.current === 'auto' ? !motion.matches && !network?.saveData : preference.current === 'play';
      if (!inView || document.hidden || !shouldPlay) {
        video.pause();
      } else if (video.paused && !video.error) {
        play(video);
      }
    }
    function preferenceChanged() {
      if (preference.current === 'play') preference.current = 'auto';
      sync();
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.15;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(video);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', preferenceChanged);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', preferenceChanged);
      video.pause();
    };
  }, []);

  function toggle() {
    const video = film.current!;
    preference.current = video.paused ? 'play' : 'pause';
    if (video.paused) play(video);
    else video.pause();
  }

  return (
    <section id="film" className={s.hero} aria-labelledby="home-title">
      <div className={s.stage}>
        <div className={s.intro}>
          <h1 id="home-title">
            让每个观点，
            <br />
            都有<em>出处</em>。
          </h1>
          <p>
            阅读、整理、写作与引用追踪，
            <br />
            在一个工作台里完成。
          </p>
          <div className={s.actions}>
            <a className={s.primary} href="#start">
              免费体验引用追踪 <ArrowRight size={18} />
            </a>
            <Link className={s.secondary} href="/library">
              进入阅读空间 <ChevronRight size={18} />
            </Link>
          </div>
        </div>
        <div className={s.backdrop} aria-hidden="true">
          <video
            ref={film}
            muted
            playsInline
            loop
            preload="none"
            disablePictureInPicture
            data-ready={ready}
            data-playing={playing}
            hidden={failed}
            onLoadedData={() => setReady(true)}
            onPlaying={() => {
              setReady(true);
              setPlaying(true);
            }}
            onPause={() => setPlaying(false)}
            onError={() => {
              setFailed(true);
              setScene(0);
            }}
            onTimeUpdate={({ currentTarget }) => {
              const time = currentTarget.currentTime;
              const index = scenes.findLastIndex(({ start }) => time >= start);
              if (index >= 0 && scene !== index) setScene(index);
            }}
          />
        </div>
      </div>
      {!failed && (
        <div className={s.controls} role="group" aria-label="引用追踪短片">
          {scenes.map(({ title, seek }, i) => (
            <button
              type="button"
              key={title}
              className={s.chapter}
              aria-current={i === scene ? 'step' : undefined}
              aria-label={'跳到' + title}
              onClick={() => {
                const video = film.current!;
                if (!video.src) {
                  video.preload = 'auto';
                  loadFilm(video);
                }
                video.currentTime = seek;
              }}
            >
              {title}
            </button>
          ))}
          <button
            type="button"
            className={s.play}
            onClick={toggle}
            aria-label={playing ? '暂停短片' : '播放短片'}
          >
            {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          </button>
        </div>
      )}
    </section>
  );
}
