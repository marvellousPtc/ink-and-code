'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download } from 'lucide-react';
import type { Desk } from '@/lib/clippings';
import s from './desk.module.css';

const styles = [
  ['日光', '#fff9e8', '#27241f', '#efb53f', '#766b57'],
  ['深海', '#142839', '#fffaf0', '#8dd6dc', '#b3cad7'],
  ['松林', '#e5eee5', '#163f38', '#83bd9d', '#46695f'],
];

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const row of text.split(/\r?\n/)) {
    let line = '';
    for (const char of Array.from(row)) {
      if (
        line &&
        ctx.measureText(line + char).width > width &&
        !/^[。！？；：，、）》”」』.,!?]$/u.test(char)
      ) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    lines.push(line);
  }
  return lines;
}

// Typeset the actual selected quote and note locally, without sending text to a rendering service.
export default function QuoteCard({ desk }: { desk: Desk }) {
  const [index, setIndex] = useState(0),
    [tone, setTone] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState('');
  const clip = desk.clips[index],
    source = desk.sources[clip.source],
    line = source.lines[clip.line];
  useEffect(() => {
    const c = canvas.current,
      ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const [, paper, ink, accent, sub] = styles[tone];
    const font = ' "Songti SC", "Noto Serif CJK SC", serif';
    const sans = ' -apple-system, "PingFang SC", sans-serif';
    const size = line.text.length < 55 ? 66 : line.text.length < 180 ? 52 : 39;
    ctx.font = '600 ' + size + 'px' + font;
    const quote = wrap(ctx, line.text, 865);
    ctx.font = '34px' + sans;
    const notes = clip.note.trim() ? wrap(ctx, clip.note.trim(), 865) : [];
    ctx.font = '30px' + sans;
    const origin = wrap(ctx, '《' + source.title + '》  ·  第 ' + line.paragraph + ' 段', 865);
    const space = quote.length * size * 1.62 + origin.length * 50 + notes.length * 58;
    c.width = 1080;
    c.height = Math.ceil(Math.max(1296, space + 512));
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(856, 153, 76, 0, 2 * Math.PI);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ink;
    for (let j = 0; j < 6; j++) {
      ctx.beginPath();
      ctx.moveTo(490, 248 + j * 10);
      ctx.bezierCurveTo(735, 245 + j * 8, 720, 100 + j * 12, 1110, 165 + j * 8);
      ctx.stroke();
    }
    ctx.fillStyle = ink;
    ctx.font = 'bold 180px Georgia,serif';
    ctx.fillText('“', 90, 247);
    let y = 295 + (c.height - space - 512) / 2 + size;
    ctx.font = '600 ' + size + 'px' + font;
    for (const l of quote) {
      ctx.fillText(l, 103, y, 875);
      y += size * 1.62;
    }
    ctx.fillStyle = sub;
    ctx.font = '30px' + sans;
    y += 15;
    for (const l of origin) {
      ctx.fillText(l, 102, y, 875);
      y += 50;
    }
    if (notes.length) {
      ctx.fillStyle = accent;
      ctx.fillRect(104, y + 12, 66, 7);
      y += 93;
      ctx.fillStyle = ink;
      ctx.font = '34px' + sans;
      for (const l of notes) {
        ctx.fillText(l, 104, y, 875);
        y += 58;
      }
    }
    ctx.fillStyle = sub;
    ctx.fillRect(104, c.height - 148, 872, 1);
    ctx.fillStyle = ink;
    ctx.font = 'bold 31px' + sans;
    ctx.fillText('Ink&Code', 104, c.height - 80);
    ctx.textAlign = 'right';
    ctx.fillStyle = sub;
    ctx.font = '26px' + sans;
    ctx.fillText('阅读手记    /    ' + String(index + 1).padStart(2, '0'), 973, c.height - 80);
  }, [index, tone, source, line, clip]);
  function download() {
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        setError('生成失败，请尝试更短的摘录');
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '阅读手记-' + (index + 1) + '.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }, 'image/png');
  }
  return (
    <>
      <div className={s.poster}>
        <canvas ref={canvas} aria-label={line.text + ' · ' + source.title + ' · ' + clip.note} />
      </div>
      <div className={s.split}>
        <div className={s.inline}>
          {styles.map(([name, paper], i) => (
            <button
              key={name}
              className={s.swatch}
              aria-pressed={i === tone}
              aria-label={name}
              title={name}
              onClick={() => setTone(i)}
              style={{ background: paper }}
            />
          ))}
        </div>
        {desk.clips.length > 1 && (
          <div className={s.inline}>
            <button
              className={s.icon}
              aria-label="上一张"
              disabled={!index}
              onClick={() => setIndex(index - 1)}
            >
              <ArrowLeft size={16} />
            </button>
            {index + 1} / {desk.clips.length}
            <button
              className={s.icon}
              aria-label="下一张"
              disabled={index === desk.clips.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              <ArrowRight size={16} />
            </button>
          </div>
        )}
        <button className={s.primary} onClick={download}>
          <Download size={16} />
          下载 PNG
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
