'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  Smartphone,
  Tablet,
  Upload,
} from 'lucide-react';
import s from './reading.module.css';

const passages = [
  { progress: 12, quote: '注意力，也需要一扇门。', note: '先关掉通知。' },
  { progress: 42, quote: '专注，始于决定忽略什么。', note: '把早晨留给写作。' },
  { progress: 76, quote: '留白也是思考的一部分。', note: '写完一页，去散步。' },
];

export default function ReadingPreview({ uploadHref }: { uploadHref: string }) {
  const [page, setPage] = useState(1);
  const [tablet, setTablet] = useState(false);
  const current = passages[page];
  return (
    <section id="reading" className={s.reading} aria-labelledby="reading-title">
      <div className={s.wrap}>
        <div className={s.copy}>
          <div className={s.label}>
            <CloudCheck size={21} />
            多端阅读 · 演示
          </div>
          <h2 id="reading-title">
            电脑上传，
            <br />
            {tablet ? '平板' : '手机'}接着读<span>.</span>
          </h2>
          <p>同一账号，同步进度、划线和批注。</p>
          <Link href={uploadHref}>
            <Upload size={17} />
            导入资料
          </Link>
          <div className={s.formats}>文字版 EPUB · TXT · Markdown · HTML</div>
        </div>
        <div className={s.demo} role="group" aria-label="多端阅读演示">
          <div className={s.devices}>
            {[false, true].map((small) => (
              <div
                key={String(small)}
                className={small ? s.handheld : s.laptop}
                data-tablet={small && tablet}
                aria-hidden="true"
              >
                <div className={s.screen}>
                  <div className={s.bar}>
                    <BookOpen />
                    注意力的边界
                    <b>{current.progress}%</b>
                  </div>
                  <div className={s.picture} />
                  <div className={s.page} key={page}>
                    <mark>{current.quote}</mark>
                    <i />
                    <i />
                    {current.note && (
                      <div>
                        <Check />
                        <span>{current.note}</span>
                      </div>
                    )}
                  </div>
                  <span style={{ width: current.progress + '%' }} />
                </div>
              </div>
            ))}
          </div>
          <div className={s.controls}>
            <div className={s.switch}>
              <button type="button" onClick={() => setTablet(false)} aria-pressed={!tablet}>
                <Smartphone size={15} />
                手机
              </button>
              <button type="button" onClick={() => setTablet(true)} aria-pressed={tablet}>
                <Tablet size={15} />
                平板
              </button>
            </div>
            <div className={s.flip}>
              <button
                type="button"
                aria-label="演示上一页"
                disabled={!page}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={19} />
              </button>
              <output aria-label="同步进度">{current.progress}%</output>
              <button
                type="button"
                aria-label="演示下一页"
                disabled={page === passages.length - 1}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
