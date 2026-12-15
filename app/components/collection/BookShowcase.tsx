'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookPlus } from 'lucide-react';
import Binding from './Binding';
import { sample } from '@/lib/collections/types';
import s from './showcase.module.css';
import CollectionStudio from './CollectionStudio';

export default function BookShowcase({ userId }: { userId?: string }) {
  const [mode, setMode] = useState<'sample' | 'start' | null>(null);
  return (
    <section id="collections" className={s.shelf} aria-label="博客成书">
      <div className={s.wrap}>
        <button className={s.art} onClick={() => setMode('sample')} aria-label="打开样书《在夜车上读书》">
          <Binding front={{ ...sample, binding: 'jade', title: '雨中的信' }} />
          <Binding front={{ ...sample, binding: 'russet', title: '窗边的清晨' }} />
          <Binding front={sample} />
        </button>
        <div className={s.copy}>
          <h2>把博客装订成书</h2>
          <p>一篇一章，随原稿更新。可导出 EPUB 和 PDF。</p>
        </div>
        <div className={s.actions}>
          <button className={s.try} onClick={() => setMode('sample')}>
            翻阅样书 <ArrowUpRight size={16} />
          </button>
          {userId ? (
            <button className="inkButton" onClick={() => setMode('start')}>
              <BookPlus size={17} />
              制作成书
            </button>
          ) : (
            <Link className="inkButton" href="/login?callbackUrl=%2Fadmin%3Fbind%3D1">
              <BookPlus size={17} />
              制作成书
            </Link>
          )}
        </div>
      </div>
      {mode && <CollectionStudio userId={userId} example={mode === 'sample'} close={() => setMode(null)} />}
    </section>
  );
}
