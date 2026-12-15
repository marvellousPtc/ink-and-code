import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  FilePenLine,
  Highlighter,
  Maximize2,
  MessageSquareText,
  MousePointer2,
  NotebookPen,
  PanelLeft,
  Pause,
  Play,
  Quote,
  RotateCcw,
  Search,
  Shapes,
  TextCursorInput,
  X,
} from 'lucide-react';
import s from './experience.module.css';

export const steps = [
  { title: '阅读空间', label: '阅读', icon: BookOpen },
  { title: '我的笔记', label: '批注', icon: NotebookPen },
  { title: '整理观点', label: '整理', icon: Shapes },
  { title: '写作草稿', label: '写作', icon: FilePenLine },
];

const quotes = [
  {
    title: '注意力的边界',
    quote: '专注，始于决定忽略什么。',
    note: '每天的第一个小时，留给写作。',
    role: '支持',
  },
  {
    title: '创造的节奏',
    quote: '有时，意外的打断也会带来灵感。',
    note: '散步时往往能想通卡住的问题。',
    role: '反例',
  },
  { title: '留白的价值', quote: '留出一段没有安排的时间。', note: '多长的空白最合适？', role: '待验证' },
];

type Props = {
  take: number;
  step: number;
  playing: boolean;
  paused: boolean;
  reduced: boolean;
  expanded: boolean;
  onSelect: (step: number) => void;
  onToggle: () => void;
  onExpand: () => void;
};

function Book({ index }: { index: number }) {
  return (
    <span className={s.miniCover} data-cover={index} aria-hidden="true">
      <i />
    </span>
  );
}

function Handwriting({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <>
      {Array.from(text, (letter, index) => (
        <span className={s.letter} key={index} style={{ animationDelay: delay + index * 60 + 'ms' }}>
          {letter}
        </span>
      ))}
    </>
  );
}

function Reading({ annotating }: { annotating: boolean }) {
  return (
    <>
      <article className={s.article}>
        <div className={s.photo} />
        <h3>注意力的边界</h3>
        <p>我们每天都在选择，把有限的注意力交给什么。</p>
        <p>
          <mark className={s.highlight}>
            {quotes[0].quote}
            <MousePointer2 className={s.cursor} size={21} fill="#171819" />
            <span className={s.tools}>
              <Highlighter size={15} />
              <i />
              <MessageSquareText size={15} />
              <Quote size={14} />
            </span>
          </mark>
        </p>
        <p>合上多余的标签页，关掉通知。给眼前的事情，留下一段完整的时间。</p>
      </article>
      <aside className={s.notebook}>
        <div className={s.noteTitle}>
          <NotebookPen size={17} /> 我的笔记
        </div>
        <div className={s.note}>
          <Quote size={20} fill="currentColor" strokeWidth={0} />
          <blockquote>{quotes[0].quote}</blockquote>
          <p>{annotating ? <Handwriting text={quotes[0].note} delay={550} /> : quotes[0].note}</p>
        </div>
        <div className={s.pastNote}>
          <span />
          给重要的事留出整块时间。
        </div>
      </aside>
    </>
  );
}

function Board() {
  return (
    <div className={s.board}>
      <h3>怎样给写作留出时间？</h3>
      <div className={s.columns}>
        {quotes.map((item, i) => (
          <div key={item.role}>
            <strong>
              <i />
              {item.role}
            </strong>
            <div className={s.quoteCard}>
              <Quote size={19} />
              <p>{item.quote}</p>
              <div>
                <Book index={i} />
                {item.title}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Draft() {
  return (
    <article className={s.draft}>
      <h3>给写作留出一小时</h3>
      <p>
        <Handwriting text="清晨，把手机留在另一个房间，打开昨天的草稿。" delay={350} />
        <br />
        <Handwriting text="写满一小时，再去散步。" delay={1750} />
      </p>
      <blockquote>
        <Quote size={22} />
        <div>
          {quotes[0].quote}
          <br />
          <span>《注意力的边界》</span>
        </div>
      </blockquote>
    </article>
  );
}

export default function ProductStory({
  take,
  step,
  playing,
  paused,
  reduced,
  expanded,
  onSelect,
  onToggle,
  onExpand,
}: Props) {
  const label = paused
    ? '继续操作演示'
    : playing
      ? '暂停操作演示'
      : step === 3
        ? '重播操作演示'
        : '播放操作演示';
  return (
    <div className={s.player} data-step={step} data-paused={paused} data-expanded={expanded}>
      <div className={s.shell}>
        <div className={s.window}>
          <div className={s.sidebar}>
            <div className={s.traffic} aria-hidden="true">
              <i />
              <i />
              <i />
              <PanelLeft size={16} />
            </div>
            <div className={s.rail} role="group" aria-label="工作台演示">
              {steps.map(({ title, icon: Icon }, i) => (
                <button key={title} type="button" aria-pressed={step === i} onClick={() => onSelect(i)}>
                  <Icon size={17} />
                  {title}
                </button>
              ))}
            </div>
            <div className={s.library} aria-hidden="true">
              {quotes.map(({ title }, i) => (
                <div key={title}>
                  <Book index={i} />
                  {title}
                </div>
              ))}
            </div>
          </div>
          <div className={s.toolbar}>
            <div className={s.arrows}>
              <button onClick={() => onSelect((step + 3) % 4)} aria-label="上一步">
                <ChevronLeft size={17} />
              </button>
              <button onClick={() => onSelect((step + 1) % 4)} aria-label="下一步">
                <ChevronRight size={17} />
              </button>
            </div>
            <span aria-hidden="true">
              {step < 2 ? (
                <>
                  <BookOpen size={16} />
                  阅读空间
                </>
              ) : step === 2 ? (
                <>
                  <Shapes size={16} />
                  整理观点
                </>
              ) : (
                <>
                  <Check size={15} />
                  已存为草稿
                </>
              )}
            </span>
            <div className={s.rightTools}>
              <span aria-hidden="true">
                <Search size={16} />
                <TextCursorInput size={16} />
                <Bookmark size={16} />
                <Ellipsis size={17} />
              </span>
              <button data-expand aria-label={expanded ? '退出大图演示' : '放大演示'} onClick={onExpand}>
                {expanded ? <X size={18} /> : <Maximize2 size={15} />}
              </button>
            </div>
          </div>
          <div className={s.screen} aria-hidden="true">
            <div className={s.reader} key={take}>
              <Reading annotating={step === 1} />
            </div>
            {step === 2 && <Board />}
            {step === 3 && <Draft />}
          </div>
        </div>
      </div>
      <div
        className={s.controls}
        data-dev={process.env.NODE_ENV === 'development'}
        role="group"
        aria-label="演示步骤"
      >
        {steps.map(({ label }, i) => (
          <button type="button" key={label} aria-pressed={step === i} onClick={() => onSelect(i)}>
            {label}
          </button>
        ))}
        {!reduced && (
          <button className={s.play} type="button" aria-label={label} onClick={onToggle}>
            {playing ? (
              <Pause size={15} fill="currentColor" />
            ) : step === 3 && !paused ? (
              <RotateCcw size={16} />
            ) : (
              <Play size={14} fill="currentColor" />
            )}
          </button>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {steps[step].title} ·{' '}
        {step === 0
          ? quotes[0].quote
          : step === 1
            ? quotes[0].note
            : step === 2
              ? '按支持、反例、待验证整理三处引用'
              : '保存带有笔记出处的草稿'}
      </span>
      {step === 3 && (
        <a className={s.openBoard} href="/library/synthesis">
          用自己的笔记整理观点 <ArrowUpRight size={15} />
        </a>
      )}
    </div>
  );
}
