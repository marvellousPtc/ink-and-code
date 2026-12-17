/*
 * :file description: 
 * :name: /ink-and-code/app/components/reader/EpubReaderView.tsx
 * :author: PTC
 * :copyright: (c) 2026, Tungee
 * :date created: 2026-02-07 11:33:11
 * :last editor: PTC
 * :date last edited: 2026-02-13 09:58:42
 */
'use client';

import {
  createContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useState,
  useMemo,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import HTMLFlipBook from 'react-pageflip-enhanced';
import { useServerChapters } from '@/lib/hooks/use-server-chapters';
import {
  useBookPagination,
  getChapterForPage,
} from '@/lib/hooks/use-book-pagination';
import type { ReadingSettingsData } from '@/lib/hooks/use-library';
import {
  deserializeAnchor,
  epubProgress,
  serializeAnchor,
  pageToAnchor as computeAnchorForPage,
  anchorToPage as computePageForAnchor,
} from '@/lib/reading-anchor';
import {
  selectionToHighlightAnchor,
  serializeHighlightLoc,
  deserializeHighlightLoc,
  type HighlightData,
} from '@/lib/highlight-anchor';
import type { HighlightItem } from '@/lib/hooks/use-library';
import BookPage from './BookPage';
import HighlightToolbar from './HighlightToolbar';
import NotePopover from './NotePopover';
import './epub-reader.css';

// ---- 页面状态外部存储（BookPage 子组件订阅，避免父组件重渲染） ----
export interface PageStoreType {
  subscribe: (cb: () => void) => () => void;
  getPage: () => number;
  setPage: (page: number) => void;
  getInitialPage: () => number;
  setInitialPage: (page: number) => void;
  /** 批量更新 page + initialPage，只触发一次 notify */
  setBoth: (page: number) => void;
  getLazyWindow: () => number;
  setLazyWindow: (w: number) => void;
}

export const PageStoreContext = createContext<PageStoreType | null>(null);

// ---- 高亮数据外部存储（BookPage 子组件订阅，避免 props 变化触发库重建页面集合） ----
export interface HighlightStoreType {
  subscribe: (cb: () => void) => () => void;
  getHighlights: (chapterIndex: number) => HighlightData[] | undefined;
  setHighlightsByChapter: (map: Record<number, HighlightData[]>) => void;
}

export const HighlightStoreContext = createContext<HighlightStoreType | null>(null);

function createPageStore(): PageStoreType {
  let currentPage = 0;
  let initialPage = 0;
  let lazyWindow = 10;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(l => l());
  return {
    subscribe: (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    getPage: () => currentPage,
    setPage: (p: number) => { if (currentPage !== p) { currentPage = p; notify(); } },
    getInitialPage: () => initialPage,
    setInitialPage: (p: number) => { if (initialPage !== p) { initialPage = p; notify(); } },
    /** 批量更新 page + initialPage，只触发一次 notify */
    setBoth: (p: number) => {
      const changed = currentPage !== p || initialPage !== p;
      currentPage = p; initialPage = p;
      if (changed) notify();
    },
    getLazyWindow: () => lazyWindow,
    setLazyWindow: (w: number) => { if (lazyWindow !== w) { lazyWindow = w; notify(); } },
  };
}

function createHighlightStore(): HighlightStoreType {
  let data: Record<number, HighlightData[]> = {};
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(l => l());
  return {
    subscribe: (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    getHighlights: (chapterIndex: number) => data[chapterIndex],
    setHighlightsByChapter: (map: Record<number, HighlightData[]>) => { data = map; notify(); },
  };
}

interface EpubReaderViewProps {
  navigationDisabled?: boolean;
  bookId: string;
  initialLocation?: string;
  settings?: ReadingSettingsData | null;
  highlights?: HighlightItem[];
  onProgressUpdate?: (percentage: number, location?: string, extra?: { pageNumber?: number; settingsFingerprint?: string }) => void;
  onAddHighlight?: (text: string, location: string, color?: string, note?: string) => void;
  onUpdateHighlight?: (id: string, data: { color?: string; note?: string }) => void;
  onDeleteHighlight?: (id: string) => Promise<boolean>;
  onReady?: () => void;
  /** 注册导航函数，供外部（如侧边栏高亮列表）调用跳转到指定位置 */
  onRegisterNavigate?: (fn: (location: string) => void) => void;
}

export default function EpubReaderView({
  bookId, initialLocation, navigationDisabled, settings, highlights: rawHighlights, onProgressUpdate, onAddHighlight, onUpdateHighlight, onDeleteHighlight, onReady, onRegisterNavigate,
}: EpubReaderViewProps) {
  // ---- 容器尺寸 ----
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize(prev => {
        if (prev.w === 0 && prev.h === 0) return { w: rect.width, h: rect.height };
        const wc = Math.abs(rect.width - prev.w) > 1;
        const hc = Math.abs(rect.height - prev.h) > 1;
        return (wc || hc) ? { w: rect.width, h: hc ? rect.height : prev.h } : prev;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 父级按 bookId 重新挂载。后续进度请求返回时，不能覆盖已经翻到的页面。
  const [initial] = useState(() => deserializeAnchor(initialLocation));

  // ---- 服务端章节 ----
  const {
    chaptersMeta, chaptersForPagination: chapters, styles: epubStyles,
    totalCharacters, isLoading, isFetchingChapters, error: loadError,
    updateCurrentChapter, isChapterLoaded, ensureChaptersLoaded,
  } = useServerChapters(bookId, initial.charOffset, initial.anchor?.chapterIndex);

  const isMobile = containerSize.w > 0 && containerSize.w < 768;
  const settingsPageWidth = settings?.pageWidth ?? 800;

  const pageDimensions = useMemo(() => {
    if (containerSize.w === 0 || containerSize.h === 0) return { pageW: 400, pageH: 560 };
    if (isMobile) return { pageW: containerSize.w, pageH: containerSize.h };
    const maxBW = containerSize.w - 48;
    const targetBW = Math.min(settingsPageWidth, maxBW);
    const pw = Math.floor(targetBW / 2);
    const ph = Math.floor(Math.min(containerSize.h - 32, pw * 1.4));
    return { pageW: pw, pageH: ph };
  }, [containerSize, isMobile, settingsPageWidth]);

  const pagePadding = isMobile ? 16 : 40;
  const contentWidth = Math.max(200, pageDimensions.pageW - pagePadding * 2);
  const contentHeight = Math.max(200, pageDimensions.pageH - pagePadding * 2 - 24);

  const pagination = useBookPagination(chapters, chaptersMeta, epubStyles, settings, contentWidth, contentHeight);

  // ---- 章节字符偏移表 ----
  const { chapterTextLengths, chapterCumOffsets, totalTextLength } = useMemo(() => {
    if (chaptersMeta.length === 0) return { chapterTextLengths: [] as number[], chapterCumOffsets: [0], totalTextLength: totalCharacters };
    const lens: number[] = [], cum: number[] = [0];
    let t = 0;
    for (const m of chaptersMeta) { lens.push(m.charLength); t += m.charLength; cum.push(t); }
    return { chapterTextLengths: lens, chapterCumOffsets: cum, totalTextLength: t };
  }, [chaptersMeta, totalCharacters]);

  const pageToCharOffset = useCallback((page: number): number => {
    if (totalTextLength === 0 || pagination.totalPages === 0) return 0;
    const info = getChapterForPage(page, pagination.chapterPageRanges);
    if (info) {
      const chIdx = info.chapterIndex;
      const chPages = pagination.chapterPageRanges[chIdx]?.pageCount ?? 1;
      return Math.round(chapterCumOffsets[chIdx] + (info.pageInChapter / Math.max(1, chPages)) * chapterTextLengths[chIdx]);
    }
    return Math.round((page / Math.max(1, pagination.totalPages - 1)) * totalTextLength);
  }, [totalTextLength, pagination.totalPages, pagination.chapterPageRanges, chapterCumOffsets, chapterTextLengths]);

  const charOffsetToPage = useCallback((offset: number): number => {
    if (totalTextLength === 0 || pagination.totalPages === 0 || offset <= 0) return 0;
    if (pagination.chapterPageRanges.length > 0) {
      let chIdx = 0;
      for (let i = 1; i < chapterCumOffsets.length; i++) { if (offset < chapterCumOffsets[i]) { chIdx = i - 1; break; } chIdx = i - 1; }
      const localOff = offset - chapterCumOffsets[chIdx];
      const ratio = Math.min(localOff / (chapterTextLengths[chIdx] || 1), 1);
      const range = pagination.chapterPageRanges[chIdx];
      if (range) return Math.min(range.startPage + Math.min(Math.round(ratio * range.pageCount), range.pageCount - 1), pagination.totalPages - 1);
    }
    return Math.min(Math.round((offset / totalTextLength) * (pagination.totalPages - 1)), pagination.totalPages - 1);
  }, [totalTextLength, pagination.totalPages, pagination.chapterPageRanges, chapterCumOffsets, chapterTextLengths]);

  // ---- 排版设置 ----
  const theme = settings?.theme || 'light';
  const themeClass = theme === 'dark' ? 'book-theme-dark' : theme === 'sepia' ? 'book-theme-sepia' : '';
  const fontSize = settings?.fontSize ?? 16;
  const lineHeightVal = settings?.lineHeight ?? 1.8;
  const fontFamily = settings?.fontFamily ?? 'system';
  const settingsFingerprint = `${fontSize}_${lineHeightVal}_${fontFamily}_${pageDimensions.pageW}_${pageDimensions.pageH}`;

  const error = loadError || pagination.error;
  const emptyContent = !isLoading && !error && chaptersMeta.length === 0;
  const ready = !isLoading && !error && pagination.isReady && pagination.totalPages > 0 && containerSize.w > 0;
  const spreadSize = isMobile ? 1 : 2;

  // 延迟加载可能改变前面章节的估算页数。相同排版下保留章内页码，
  // 换设备或重新排版时优先恢复内容锚点，旧书签仍支持 char:N|page:P|fp:...。
  type Position = typeof initial & { localPage?: { chapterIndex: number; pageInChapter: number } };
  const [position, setPosition] = useState<Position>(initial);
  const currentPage = useMemo(() => {
    if (!ready) return 0;
    const ranges = pagination.chapterPageRanges;
    if (position.settingsFingerprint === settingsFingerprint && position.localPage) {
      const range = ranges[position.localPage.chapterIndex];
      if (range) return range.startPage + Math.min(position.localPage.pageInChapter, range.pageCount - 1);
    }
    if (position.anchor && ranges[position.anchor.chapterIndex]) {
      return Math.min(pagination.totalPages - 1, computePageForAnchor(position.anchor, ranges, pagination.blockMaps));
    }
    if (position.settingsFingerprint === settingsFingerprint && position.pageNumber >= 0 &&
        position.pageNumber < pagination.totalPages) {
      return position.pageNumber;
    }
    return charOffsetToPage(position.charOffset);
  }, [position, ready, pagination, settingsFingerprint, charOffsetToPage]);

  // ---- 外部页面存储 ----
  const [pageStore] = useState(createPageStore);
  const LAZY_WINDOW = isMobile ? 3 : 4;
  useEffect(() => { pageStore.setLazyWindow(LAZY_WINDOW); }, [LAZY_WINDOW, pageStore]);

  // ---- 外部高亮存储（BookPage 通过 useSyncExternalStore 订阅，不通过 props） ----
  const [highlightStore] = useState(createHighlightStore);

  // 同步懒加载窗口。翻页库总是返回双页中的左页，不能用它覆盖右页上的书签。
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const flipBookRef = useRef<any>(null);
  const flipReadyRef = useRef(false);
  const [showBook, setShowBook] = useState(false);
  const settingsKey = ready ? settingsFingerprint : '';
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);
  useEffect(() => {
    if (error || emptyContent) onReadyRef.current?.();
  }, [error, emptyContent]);
  useLayoutEffect(() => {
    if (!settingsKey) return;
    const viewer = flipBookRef.current;
    return () => {
      flipReadyRef.current = false;
      // 翻页库卸载时只停止动画，仍保留 window 上的触摸和鼠标监听。
      viewer?.pageFlip()?.getUI()?.removeHandlers?.();
    };
  }, [settingsKey]);

  const visible = getChapterForPage(currentPage, pagination.chapterPageRanges);
  const chapter = visible?.chapterIndex;
  useLayoutEffect(() => {
    if (ready) pageStore.setBoth(currentPage);
  }, [ready, currentPage, pageStore]);
  useEffect(() => {
    if (!ready || chapter === undefined) return;
    updateCurrentChapter(chapter);
    // 目录、笔记和书签都可能跳到尚未预取的章节。双页还需加载相邻页。
    const from = Math.max(0, chapter - 3);
    const to = Math.min(chaptersMeta.length - 1, chapter + 3);
    if (!isChapterLoaded(chapter) || !isChapterLoaded(from) || !isChapterLoaded(to)) {
      ensureChaptersLoaded(from, to);
    }
  }, [ready, chapter, chaptersMeta.length, updateCurrentChapter, isChapterLoaded, ensureChaptersLoaded]);

  // 仅主动翻页和跳转上报进度，忽略挂载、预取、排版、双页归一化产生的 flip 事件。
  const reported = useRef<Position>(initial);
  useEffect(() => {
    if (!ready || reported.current === position || chapter === undefined ||
        !pagination.chapterPageRanges[chapter]?.measured) return;
    reported.current = position;
    const anchor = position.anchor ?? computeAnchorForPage(currentPage, pagination.chapterPageRanges, pagination.blockMaps);
    const offset = pageToCharOffset(currentPage);
    const exact = anchor && computePageForAnchor(anchor, pagination.chapterPageRanges, pagination.blockMaps) === currentPage
      ? anchor : null;
    const loc = exact
      ? serializeAnchor(exact, offset)
      : `char:${offset}|page:${currentPage}|fp:${settingsFingerprint}`;
    const last = Math.floor((pagination.totalPages - 1) / spreadSize);
    const blocks = pagination.blockMaps.find(m => m.chapterIndex === chapter)?.blocks ?? [];
    const pct = epubProgress(exact, blocks, chaptersMeta[chapter], totalTextLength, offset, Math.floor(currentPage / spreadSize) === last);
    onProgressUpdate?.(pct, loc, { pageNumber: currentPage, settingsFingerprint });
  }, [ready, position, chapter, currentPage, pagination, pageToCharOffset, spreadSize, settingsFingerprint, onProgressUpdate, chaptersMeta, totalTextLength]);

  const handleFlip = useCallback(({ data: page }: { data: number }) => {
    if (!ready || !flipReadyRef.current || Math.floor(page / spreadSize) === Math.floor(currentPage / spreadSize)) return;
    const localPage = getChapterForPage(page, pagination.chapterPageRanges);
    if (!localPage) return;
    const anchor = computeAnchorForPage(page, pagination.chapterPageRanges, pagination.blockMaps);
    setPosition({
      localPage,
      anchor: anchor && computePageForAnchor(anchor, pagination.chapterPageRanges, pagination.blockMaps) === page ? anchor : null,
      charOffset: pageToCharOffset(page),
      pageNumber: page,
      settingsFingerprint,
    });
  }, [ready, currentPage, spreadSize, pagination, pageToCharOffset, settingsFingerprint]);

  // ---- 高亮数据：按章节分组 + 转换为 HighlightData ----
  const highlightsByChapter = useMemo(() => {
    const map: Record<number, HighlightData[]> = {};
    if (!rawHighlights || rawHighlights.length === 0) return map;
    for (const hl of rawHighlights) {
      const anchor = deserializeHighlightLoc(hl.location);
      if (!anchor) continue;
      const data: HighlightData = {
        id: hl.id,
        chapterIndex: anchor.chapterIndex,
        startBlockIndex: anchor.startBlockIndex,
        startCharOffset: anchor.startCharOffset,
        endBlockIndex: anchor.endBlockIndex,
        endCharOffset: anchor.endCharOffset,
        text: hl.text,
        color: hl.color,
        note: hl.note,
      };
      if (!map[data.chapterIndex]) map[data.chapterIndex] = [];
      map[data.chapterIndex].push(data);
    }
    return map;
  }, [rawHighlights]);

  // 同步高亮数据到外部存储 → BookPage 通过 useSyncExternalStore 自动重渲染
  useEffect(() => { highlightStore.setHighlightsByChapter(highlightsByChapter); }, [highlightsByChapter, highlightStore]);

  // ---- 高亮工具栏状态 ----
  interface ToolbarState {
    visible: boolean;
    x: number;
    y: number;
    flipDown: boolean; // true = 弹窗在文字下方（顶部空间不足时）
    chapterIndex: number;
    text: string;
  }
  const [toolbar, setToolbar] = useState<ToolbarState>({ visible: false, x: 0, y: 0, flipDown: false, chapterIndex: 0, text: '' });
  // 保存选区锚点，以便在工具栏操作时使用
  const pendingHighlightRef = useRef<{ chapterIndex: number; location: string; text: string } | null>(null);

  // ---- 笔记弹窗状态 ----
  interface PopoverState {
    visible: boolean;
    readOnly: boolean;
    x: number;
    y: number;
    flipDown: boolean; // true = 弹窗在文字下方（顶部空间不足时）
    highlightId: string;
    text: string;
    color: string;
    note: string | null;
  }
  const [popover, setPopover] = useState<PopoverState>({ visible: false, readOnly: false, x: 0, y: 0, flipDown: false, highlightId: '', text: '', color: 'yellow', note: null });

  // ---- 划线模式（禁用翻页手势，启用文字选择） ----
  const [selectionMode, setSelectionMode] = useState(false);
  const bookFrameRef = useRef<HTMLDivElement>(null);

  const toggleSelectionMode = useCallback(() => {
    setToolbar(prev => prev.visible ? { ...prev, visible: false } : prev);
    setPopover(prev => prev.visible ? { ...prev, visible: false } : prev);
    window.getSelection()?.removeAllRanges();
    setSelectionMode(prev => !prev);
  }, []);

  // 事件拦截层：capture 阶段拦截 mousedown/touchstart。
  // 1. 始终拦截点击 <mark> 高亮文字（阻止翻页，让 mouseup 显示弹窗）
  // 2. 划线模式下拦截所有事件（阻止翻页，启用文字选择）
  // 仅 stopPropagation()，不 preventDefault() — 浏览器原生行为不受影响。
  // 用 ref 追踪 selectionMode，避免闭包捕获旧值，同时减少 effect 重建次数。
  const selectionModeForInterceptRef = useRef(selectionMode);
  useEffect(() => { selectionModeForInterceptRef.current = selectionMode; }, [selectionMode]);

  useEffect(() => {
    const frame = bookFrameRef.current;
    if (!frame) return;

    const intercept = (e: Event) => {
      const t = e.target as HTMLElement;
      // 不拦截 UI 控件
      if (t.closest('dialog') || t.closest('.hl-toolbar') || t.closest('.hl-popover') || t.closest('.hl-note-viewer') || t.closest('.hl-mode-toggle') || t.closest('.hl-ai-menu')) return;
      // 始终拦截点击高亮文字
      if (t.closest('mark.hl-mark')) { e.stopPropagation(); return; }
      // 划线模式：拦截全部
      if (selectionModeForInterceptRef.current) { e.stopPropagation(); }
    };

    frame.addEventListener('mousedown', intercept, true);
    frame.addEventListener('touchstart', intercept, true);
    return () => {
      frame.removeEventListener('mousedown', intercept, true);
      frame.removeEventListener('touchstart', intercept, true);
    };
    // settingsKey 变化时书页重新挂载，bookFrameRef 更新，需要重新绑定
  }, [settingsKey]);

  // 只读笔记弹窗 → 切换到编辑模式
  const handleSwitchToEdit = useCallback(() => {
    setPopover(prev => ({ ...prev, readOnly: false }));
    setSelectionMode(true);
  }, []);

  // ---- 文字选择 → 显示工具栏 / 点击高亮 → 显示笔记弹窗 ----
  const selectionModeRef = useRef(selectionMode);
  useEffect(() => { selectionModeRef.current = selectionMode; }, [selectionMode]);

  const handleMouseUp = useCallback((e: MouseEvent) => {
    // 忽略 UI 控件内部的事件
    const target = e.target as HTMLElement;
    if (target.closest('.hl-toolbar') || target.closest('.hl-popover') || target.closest('.hl-note-viewer') || target.closest('.hl-ai-menu')) return;

    // 检查是否点击了已高亮的文字
    const markEl = target.closest('mark.hl-mark') as HTMLElement | null;
    if (markEl) {
      const hlId = markEl.getAttribute('data-hl-id');
      if (hlId && rawHighlights) {
        const hl = rawHighlights.find(h => h.id === hlId);
        if (hl) {
          const rect = markEl.getBoundingClientRect();
          const frameRect = bookFrameRef.current?.getBoundingClientRect();
          if (frameRect) {
            // 判断弹窗方向：顶部空间不足时翻转到下方
            // 编辑弹窗约 280px 高，只读弹窗约 160px 高
            const isReadOnly = !selectionModeRef.current;
            const spaceAbove = rect.top - frameRect.top;
            const threshold = isReadOnly ? 160 : 280;
            const flipDown = spaceAbove < threshold;
            setToolbar({ visible: false, x: 0, y: 0, flipDown: false, chapterIndex: 0, text: '' });
            setPopover({
              visible: true,
              readOnly: isReadOnly,
              x: rect.left + rect.width / 2 - frameRect.left,
              y: flipDown ? (rect.bottom - frameRect.top) : (rect.top - frameRect.top),
              flipDown,
              highlightId: hl.id,
              text: hl.text,
              color: hl.color,
              note: hl.note,
            });
          }
          return;
        }
      }
    }

    // 关闭弹窗
    setPopover(prev => prev.visible ? { ...prev, visible: false } : prev);

    // 非划线模式下不处理文字选择
    if (!selectionModeRef.current) {
      setToolbar(prev => prev.visible ? { ...prev, visible: false } : prev);
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setToolbar(prev => prev.visible ? { ...prev, visible: false } : prev);
      return;
    }

    const text = sel.toString().trim();
    if (!text) {
      setToolbar(prev => prev.visible ? { ...prev, visible: false } : prev);
      return;
    }

    // 找到包含选区的 .epub-page-content 元素
    const anchorNode = sel.anchorNode;
    const contentEl = anchorNode && (anchorNode.nodeType === Node.TEXT_NODE ? anchorNode.parentElement : anchorNode as HTMLElement)?.closest('.epub-page-content') as HTMLElement | null;
    if (!contentEl) {
      setToolbar(prev => prev.visible ? { ...prev, visible: false } : prev);
      return;
    }

    // 双页可能跨章，按选区所在的 DOM 确定章节，不能用左侧页码。
    const chapterIndex = Number(contentEl.dataset.chapterIndex);
    if (!Number.isInteger(chapterIndex)) return;
    const hlAnchor = selectionToHighlightAnchor(contentEl, chapterIndex);
    if (!hlAnchor) return;

    const location = serializeHighlightLoc(hlAnchor);
    pendingHighlightRef.current = { chapterIndex, location, text };

    // 定位工具栏
    const range = sel.getRangeAt(0);
    const rangeRect = range.getBoundingClientRect();
    const frameRect = bookFrameRef.current?.getBoundingClientRect();
    if (frameRect) {
      const spaceAbove = rangeRect.top - frameRect.top;
      const flipDown = spaceAbove < 50; // 工具栏约 40px 高
      setToolbar({
        visible: true,
        x: rangeRect.left + rangeRect.width / 2 - frameRect.left,
        y: flipDown ? (rangeRect.bottom - frameRect.top) : (rangeRect.top - frameRect.top),
        flipDown,
        chapterIndex,
        text,
      });
    }
  }, [rawHighlights]);

  // 监听 mouseup
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('mouseup', handleMouseUp);
    return () => el.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseUp]);

  // ---- 工具栏操作回调 ----
  const handleToolbarHighlight = useCallback((color: string) => {
    const pending = pendingHighlightRef.current;
    if (!pending) return;
    onAddHighlight?.(pending.text, pending.location, color);
    pendingHighlightRef.current = null;
    window.getSelection()?.removeAllRanges();
  }, [onAddHighlight]);

  const handleToolbarNote = useCallback(() => {
    const pending = pendingHighlightRef.current;
    if (!pending) return;
    // 先创建高亮（默认黄色），然后通过监听新增高亮来弹出笔记弹窗
    onAddHighlight?.(pending.text, pending.location, 'yellow');
    pendingHighlightRef.current = null;
    window.getSelection()?.removeAllRanges();
    // TODO: 理想情况下应等高亮创建完成后弹出笔记编辑弹窗
    // 当前实现是创建后用户点击高亮文字来编辑笔记
  }, [onAddHighlight]);

  const handleToolbarCopy = useCallback(() => {
    const pending = pendingHighlightRef.current;
    if (pending) {
      navigator.clipboard.writeText(pending.text).catch(() => {});
    }
    pendingHighlightRef.current = null;
    window.getSelection()?.removeAllRanges();
  }, []);

  const handleToolbarClose = useCallback(() => {
    setToolbar(prev => ({ ...prev, visible: false }));
  }, []);

  // ---- 笔记弹窗操作回调 ----
  const handlePopoverUpdate = useCallback((id: string, data: { color?: string; note?: string }) => {
    onUpdateHighlight?.(id, data);
  }, [onUpdateHighlight]);

  const handlePopoverDelete = useCallback((id: string) => {
    return onDeleteHighlight?.(id);
  }, [onDeleteHighlight]);

  const handlePopoverClose = useCallback(() => {
    setPopover(prev => ({ ...prev, visible: false }));
  }, []);

  // ---- 修复 react-pageflip-enhanced 内部 bug ----
  // 库内部 getBottomPage/getFlippingPage 可能返回 undefined（索引越界），
  // 但 setRightPage 等方法只检查 !== null，导致对 undefined 调用 .setOrientation() 崩溃。
  // 在 Render 对象上包裹这些方法，将 undefined 转为 null。
  //
  // 使用 onInit 回调而非 useEffect：
  // key={settingsKey} 导致 HTMLFlipBook 重新挂载，其内部 PageFlip 实例在第二个 render cycle
  // 的 effect 中才创建。而父组件的 useEffect 在第一个 cycle 就运行了——此时
  // flipBookRef.current.pageFlip() 返回 undefined，导致 monkeypatch 永远无法应用。
  // onInit 在 PageFlip.loadFromHTML 完成后立即触发，此时 render 对象已就绪。
  const handleFlipBookInit = useCallback(() => {
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    flipReadyRef.current = true;
    setShowBook(true);
    onReadyRef.current?.();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const render = (pf as any).render;
    if (!render) return;
    const methods = ['setRightPage', 'setLeftPage', 'setBottomPage', 'setFlippingPage'] as const;
    for (const m of methods) {
      if (typeof render[m] === 'function' && !render[`__patched_${m}`]) {
        const original = render[m].bind(render);
        render[m] = (page: unknown) => original(page ?? null);
        render[`__patched_${m}`] = true;
      }
    }
  }, []);

  // ---- 翻页时不触发父级工具栏显隐 ----
  // 翻页库在 mousedown/mouseup（桌面）或 touchend（移动端）触发翻页时，
  // 会同步把内部状态置为 'flipping'/'user_fold'。浏览器随后派发的 click 事件
  // 会冒泡到父级阅读页的 onClick={handleToggleToolbar}，导致翻页同时切换工具栏。
  // 在捕获阶段检测：若翻页库正处于翻页状态，说明此次点击已用于翻页，阻止冒泡。
  const handleClickCapture = useCallback((e: ReactMouseEvent) => {
    const pf = flipBookRef.current?.pageFlip?.();
    if (pf && pf.getState() !== 'read') {
      e.stopPropagation();
    }
  }, []);

  // ---- 键盘 ----
  useEffect(() => {
    if (navigationDisabled || !ready) return;
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey ||
          document.querySelector('dialog[open]') ||
          (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]'))) return;
      const pf = flipBookRef.current?.pageFlip();
      if (!pf) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') pf.flipNext();
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') pf.flipPrev();
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [navigationDisabled, ready]);

  // 目录 char:N、书签 anchor:... 和划线 hl:... 共用恢复和预取逻辑。
  useEffect(() => {
    onRegisterNavigate?.((location) => {
      const highlight = deserializeHighlightLoc(location);
      const next = deserializeAnchor(location);
      if (highlight) {
        next.anchor = {
          chapterIndex: highlight.chapterIndex,
          blockIndex: highlight.startBlockIndex,
          charOffset: highlight.startCharOffset,
          textSnippet: highlight.text.slice(0, 30),
        };
      }
      if (next.anchor ? !chaptersMeta[next.anchor.chapterIndex] : !/^char:\d+(?:\||$)/.test(location)) return;
      setPosition(next);
    });
  }, [onRegisterNavigate, chaptersMeta]);

  // ---- 页面数据 ----
  const chapterPageCounts = useMemo(() => {
    const c: Record<number, number> = {};
    for (const r of pagination.chapterPageRanges) c[r.chapterIndex] = r.pageCount;
    return c;
  }, [pagination.chapterPageRanges]);

  const allPages = useMemo(() => {
    if (pagination.totalPages === 0 || containerSize.w === 0) return [];
    return Array.from({ length: pagination.totalPages }, (_, i) => {
      const info = getChapterForPage(i, pagination.chapterPageRanges);
      const ci = info?.chapterIndex ?? 0;
      return { globalPageIndex: i, chapterIndex: ci, pageInChapter: info?.pageInChapter ?? 0, chapterPages: chapterPageCounts[ci] ?? 1 };
    });
  }, [pagination.totalPages, pagination.chapterPageRanges, chapterPageCounts, containerSize.w]);

  const stableChildren = useMemo(() => allPages.map(p => (
    <BookPage key={p.globalPageIndex} pageIndex={p.globalPageIndex}
      chapterIndex={p.chapterIndex}
      chapterHtml={chapters[p.chapterIndex]?.html || ''} pageInChapter={p.pageInChapter}
      chapterPages={p.chapterPages} pageWidth={contentWidth} pageHeight={contentHeight}
      pageNumber={p.globalPageIndex + 1} totalPages={pagination.totalPages}
      fontSize={fontSize} lineHeight={lineHeightVal} fontFamily={fontFamily} theme={theme} padding={pagePadding} />
  )), [allPages, chapters, contentWidth, contentHeight, pagination.totalPages, fontSize, lineHeightVal, fontFamily, theme, pagePadding]);

  return (
    <div ref={containerRef} className={`book-container ${themeClass}`}>
      {error && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <p className="text-sm opacity-60 mb-2">EPUB 加载失败</p>
            <p role="alert" className="text-xs opacity-70">{error}</p>
            <button className="mt-4 text-sm underline" onClick={() => window.location.reload()}>重新加载</button>
          </div>
        </div>
      )}

      {emptyContent && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <p className="text-sm opacity-60 mb-2">EPUB 内容为空</p>
            <p className="text-xs opacity-40">未能从该文件中提取到任何章节内容</p>
          </div>
        </div>
      )}

      {/* 在测量前加载书籍排版，分页和显示使用同一套规则。 */}
      {epubStyles && <style>{epubStyles}</style>}

      {allPages.length > 0 && containerSize.w > 0 && settingsKey && (
        <div ref={bookFrameRef} className={`book-frame ${selectionMode ? 'hl-selection-active' : ''}`}
          onClickCapture={handleClickCapture}
          style={{ position: 'relative', opacity: showBook ? 1 : 0, transition: 'opacity 0.3s ease-in' }}>
          {!isMobile && <div className="book-shadow" />}
          {!isMobile && <div className="page-stack-left" />}
          {!isMobile && <div className="page-stack-right" />}

          <HighlightStoreContext.Provider value={highlightStore}>
          <PageStoreContext.Provider value={pageStore}>
            <HTMLFlipBook key={settingsKey} ref={flipBookRef} className="book-flipbook"
              width={pageDimensions.pageW} height={pageDimensions.pageH} size="fixed"
              minWidth={200} maxWidth={600} minHeight={300} maxHeight={900}
              showCover={false} mobileScrollSupport={true} useMouseEvents={true}
              usePortrait={isMobile} singlePage={isMobile}
              flippingTime={isMobile ? 300 : 400}
              drawShadow={false} maxShadowOpacity={0}
              showPageCorners={false} disableFlipByClick={isMobile} clickEventForward={!isMobile}
              swipeDistance={15} startPage={currentPage} startZIndex={2} autoSize={false}
              renderOnlyPageLengthChange={false}
              onInit={handleFlipBookInit} onFlip={handleFlip} style={{}}>
              {stableChildren}
            </HTMLFlipBook>
          </PageStoreContext.Provider>
          </HighlightStoreContext.Provider>

          {!isMobile && <div className="book-spine" />}

          {/* 高亮工具栏 */}
          {toolbar.visible && (
            <HighlightToolbar
              position={{ x: toolbar.x, y: toolbar.y }}
              flipDown={toolbar.flipDown}
              onHighlight={handleToolbarHighlight}
              onNote={handleToolbarNote}
              onCopy={handleToolbarCopy}
              onClose={handleToolbarClose}
            />
          )}

          {/* 笔记弹窗：编辑模式 */}
          {popover.visible && !popover.readOnly && (
            <NotePopover
              position={{ x: popover.x, y: popover.y }}
              flipDown={popover.flipDown}
              highlightId={popover.highlightId}
              text={popover.text}
              color={popover.color}
              note={popover.note}
              onUpdate={handlePopoverUpdate}
              onDelete={handlePopoverDelete}
              onClose={handlePopoverClose}
            />
          )}

          {/* 笔记弹窗：只读模式（非划线模式下点击高亮文字） */}
          {popover.visible && popover.readOnly && (
            <div
              className="hl-note-viewer"
              style={{
                position: 'absolute', zIndex: 100,
                left: popover.x, top: popover.y,
                transform: popover.flipDown
                  ? 'translate(-50%, 0%) translateY(12px)'
                  : 'translate(-50%, -100%) translateY(-12px)',
              }}
              onMouseDown={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
            >
              {/* 颜色标记条 */}
              <div className="hl-nv-bar" style={{
                background: popover.color === 'yellow' ? '#ffd84d' : popover.color === 'green' ? '#6cc96c' : popover.color === 'blue' ? '#5ca8ff' : popover.color === 'pink' ? '#ff7fa0' : '#a47aff',
              }} />

              {/* 引用文字 */}
              <div className="hl-nv-quote">
                &ldquo;{popover.text.length > 100 ? popover.text.slice(0, 100) + '…' : popover.text}&rdquo;
              </div>

              {/* 笔记内容 */}
              {popover.note ? (
                <div className="hl-nv-note">{popover.note}</div>
              ) : (
                <div className="hl-nv-empty">暂无笔记</div>
              )}

              {/* 底部操作 */}
              <div className="hl-nv-footer">
                <button className="hl-nv-edit" onClick={handleSwitchToEdit}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  编辑
                </button>
                <button className="hl-nv-close" onClick={handlePopoverClose}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          {/* 划线模式切换按钮 */}
          <button
            className={`hl-mode-toggle ${selectionMode ? 'hl-mode-active' : ''}`}
            onClick={(e) => { e.stopPropagation(); toggleSelectionMode(); }}
            title={selectionMode ? '退出划线模式（可用键盘 ← → 翻页）' : '进入划线模式'}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill={selectionMode ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            <span className="hl-mode-label">{selectionMode ? '划线中' : '划线'}</span>
          </button>

          {isFetchingChapters && showBook && (
            <div style={{
              position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 20,
              display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 20,
              background: theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
              backdropFilter: 'blur(8px)', pointerEvents: 'none',
            }}>
              <div style={{
                width: 12, height: 12,
                border: `2px solid ${theme === 'dark' ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.15)'}`,
                borderTop: `2px solid ${theme === 'dark' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)'}`,
                borderRadius: '50%', animation: 'spin 0.8s linear infinite',
              }} />
              <span style={{ fontSize: 11, opacity: 0.6, color: theme === 'dark' ? '#fff' : '#333',
                fontFamily: 'Georgia, "Times New Roman", "Songti SC", serif', letterSpacing: '0.5px' }}>
                加载中…
              </span>
            </div>
          )}
        </div>
      )}

      <div className="book-loading" style={{
        position: 'absolute', inset: 0, zIndex: 30,
        background: theme === 'dark' ? 'rgb(26,23,20)' : theme === 'sepia' ? 'rgb(228,216,191)' : 'rgb(250,247,242)',
        opacity: (!error && !emptyContent && (!showBook || !pagination.isReady)) ? 1 : 0,
        pointerEvents: (!error && !emptyContent && (!showBook || !pagination.isReady)) ? 'auto' : 'none',
        transition: 'opacity 0.15s ease',
      }}>
        <div className="book-loading-spinner" />
        <span className="text-xs opacity-50" style={{ fontFamily: 'Georgia, "Times New Roman", "Songti SC", serif', letterSpacing: '1px' }}>
          {isLoading ? '正在加载章节…' : '排版中…'}
        </span>
      </div>
    </div>
  );
}
