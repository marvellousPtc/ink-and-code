/*
 * :date created: 2026-02-07 11:33:11
 * :file description: 
 * :name: /ink-and-code/app/library/read/[id]/page.tsx
 * :date last edited: 2026-02-13 10:11:21
 * :last editor: PTC
 * :author: PTC
 * :copyright: (c) 2026, Tungee
 */
'use client';

import { use, useEffect, useState, useCallback, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useConfirm, deleteHighlightPrompt } from '@/app/components/ConfirmDialog';
import { deserializeAnchor } from '@/lib/reading-anchor';
import CollectionStudio from '@/app/components/collection/CollectionStudio';
import PersonalReader from '@/app/components/reader/PersonalReader';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, BookOpen, List, Settings, Bookmark, Highlighter, BookDown,
  Loader2, X, Trash2,
  Maximize, Minimize
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useBookDetail, useSaveProgress, useReadingSettings, useSaveReadingSettings, useBookmarks, useHighlights } from '@/lib/hooks/use-library';
import type { ReadingSettingsData } from '@/lib/hooks/use-library';

const EpubReaderView = dynamic(() => import('@/app/components/reader/EpubReaderView'), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin opacity-40" /></div>,
});
const PdfReaderView = dynamic(() => import('@/app/components/reader/PdfReaderView'), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin opacity-40" /></div>,
});
const HtmlReaderView = dynamic(() => import('@/app/components/reader/HtmlReaderView'), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin opacity-40" /></div>,
});

interface ReaderPageProps {
  params: Promise<{ id: string }>;
}

function subscribeViewport(listener:()=>void){
  window.addEventListener('resize',listener);
  return ()=>window.removeEventListener('resize',listener);
}

function epubContents(toc: unknown): { title: string; offset: number }[] {
  if (!Array.isArray(toc)) return [];
  return toc.filter((part) =>
    typeof part?.title === 'string' && Number.isSafeInteger(part.offset) && part.offset >= 0
  );
}

export default function ReaderPage({ params }: ReaderPageProps) {
  const { id } = use(params);
  return <ReaderSession key={id} id={id} />;
}

function ReaderSession({ id }: { id: string }) {
  const router = useRouter();
  const { book, isLoading, mutate: refreshBook } = useBookDetail(id);
  const { settings, mutate: mutateSettings } = useReadingSettings();
  const { saveSettings } = useSaveReadingSettings();
  const { saveProgress } = useSaveProgress();
  const { bookmarks, addBookmark, deleteBookmark, mutate: mutateBookmarks } = useBookmarks(id);
  const { highlights, addHighlight, deleteHighlight, updateHighlight, mutate: mutateHighlights } = useHighlights(id);

  const dataReady = !!book;
  // A previous text-only import may carry sourceFormat=epub but must keep
  // using its original text offsets. Only the stored format selects the reader.
  const format = !book?.isPrivate && book?.readableUrl
    ? (book.readableUrl.endsWith('.html') ? 'html' : 'epub')
    : book?.format ?? '';
  const isEpub = format === 'epub';
  const contents = book?.contents ?? (isEpub ? epubContents(book?.metadata?.toc) : []);
  const [readerReady, setReaderReady] = useState(false);
  const handleReaderReady = useCallback(() => setReaderReady(true), []);

  const [edition, setEdition] = useState<string | null>(null);
  // The detail request may have moved annotations after a chapter was edited.
  // Replace earlier, concurrently fetched lists with that same snapshot.
  useEffect(() => {
    if (!book?.contents) return;
    void mutateBookmarks(book.bookmarks, { revalidate: false });
    void mutateHighlights(book.highlights, { revalidate: false });
  }, [book, mutateBookmarks, mutateHighlights]);
  const [showToolbar, setShowToolbar] = useState(true);
  const [showSidebar, setShowSidebar] = useState<'toc' | 'bookmarks' | 'highlights' | 'settings' | null>(null);
  // 进度值存 ref（每次翻页更新，零开销），UI 显示用低频 state（≤1次/秒）
  const percentageRef = useRef(0);
  const currentLocationRef = useRef<string | null>(null);
  const [displayPercentage, setDisplayPercentage] = useState(0);
  const displayPctTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 自动隐藏工具栏（移动端始终生效，桌面端仅全屏时生效）
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobile=useSyncExternalStore(subscribeViewport,()=>window.innerWidth<768,()=>false);
  const containerElRef = useRef<HTMLDivElement>(null);

  // ---- 全屏 API ----
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerElRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen toggle failed:', err);
    }
  }, []);

  // 监听全屏变化（包括按 Esc 退出）
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);
      if (fs) {
        // 进入全屏：3秒后自动隐藏工具栏
        if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = setTimeout(() => {
          if (!showSidebar) setShowToolbar(false);
        }, 3000);
      } else {
        // 退出全屏：恢复工具栏
        setShowToolbar(true);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [showSidebar]);

  // 全屏时鼠标移动到顶部/底部边缘显示工具栏
  useEffect(() => {
    if (!isFullscreen) return;

    const handleMouseMove = (e: MouseEvent) => {
      const nearTop = e.clientY < 60;
      const nearBottom = e.clientY > window.innerHeight - 60;

      if (nearTop || nearBottom) {
        setShowToolbar(true);
        // 重新启动自动隐藏
        if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = setTimeout(() => {
          if (!showSidebar) setShowToolbar(false);
        }, 3000);
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    return () => document.removeEventListener('mousemove', handleMouseMove);
  }, [isFullscreen, showSidebar]);

  // 键盘快捷键：F 键切换全屏
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key==='Escape') {setShowSidebar(null); return;}
      // 避免在输入框中触发
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    document.addEventListener('keydown', handleKeydown);
    return () => document.removeEventListener('keydown', handleKeydown);
  }, [toggleFullscreen]);

  const shouldAutoHide = (mobile && (!book?.isPrivate || isEpub)) || isFullscreen;
  const toolbarVisible = !shouldAutoHide || showToolbar;

  const resetAutoHide = useCallback(() => {
    if (!shouldAutoHide) return;
    if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
    autoHideTimerRef.current = setTimeout(() => {
      if (!showSidebar) setShowToolbar(false);
    }, 3000);
  }, [showSidebar, shouldAutoHide]);

  // 工具栏显示时启动自动隐藏计时器
  useEffect(() => {
    if (showToolbar && shouldAutoHide && !showSidebar) {
      resetAutoHide();
    }
    return () => {
      if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
    };
  }, [showToolbar, showSidebar, shouldAutoHide, resetAutoHide]);

  const progressExtraRef = useRef<{ pageNumber?: number; settingsFingerprint?: string }>({});
  const lastSaveRef = useRef(0);
  const dirtyPosition = useRef(false);
  const [progressFailed, setProgressFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [returning, setReturning] = useState(false);
  const progressQueue = useRef(Promise.resolve());
  const positionVersion = useRef(0);
  const debounceSaveRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Only a device that actually moved may update the shared position.
  // Background tabs stop counting time, and idle tabs send elapsed time alone.
  const flushProgress = useCallback(() => {
    if (debounceSaveRef.current) clearTimeout(debounceSaveRef.current);
    const now = Date.now();
    const delta = lastSaveRef.current ? Math.floor((now - lastSaveRef.current) / 1000) : 0;
    const moved = dirtyPosition.current;
    const loc = currentLocationRef.current;
    const pct = percentageRef.current;
    if (!moved && (!delta || (!loc && !pct))) return progressQueue.current;
    const payload = {
      bookId: id,
      readTimeDelta: Math.max(0, delta),
      ...(moved && {currentLocation: loc ?? undefined, percentage: pct, ...progressExtraRef.current}),
    };
    lastSaveRef.current = now;
    dirtyPosition.current = false;
    // Keep writes ordered. A late response must never clear a newer unsynced location.
    const version = positionVersion.current;
    progressQueue.current = progressQueue.current.then(async () => {
      try {
        await saveProgress(payload);
        if (moved && version === positionVersion.current) {
          dirtyPosition.current = false;
          setProgressFailed(false);
        }
      } catch {
        if (moved && version === positionVersion.current) {
          dirtyPosition.current = true;
          setProgressFailed(true);
        }
      } finally {
        if (moved) setRetrying(false);
      }
    });
    return progressQueue.current;
  }, [id, saveProgress]);

  async function returnToShelf() {
    if (returning) return;
    setReturning(true);
    // A flip animation may finish while a previous save is still in flight.
    let version;
    do {
      version = positionVersion.current;
      await flushProgress();
    } while (version !== positionVersion.current);
    if (dirtyPosition.current) {
      setReturning(false);
      return;
    }
    router.push('/library');
  }

  useEffect(() => {
    const resume = () => {
      lastSaveRef.current = Date.now();
      if (dirtyPosition.current) flushProgress();
    };
    const pause = () => {
      if (lastSaveRef.current || dirtyPosition.current) flushProgress();
      lastSaveRef.current = 0;
    };
    const visibility = () => document.hidden ? pause() : resume();
    if (!document.hidden) resume();
    const interval = setInterval(() => {
      if (!document.hidden) flushProgress();
    }, 30000);
    const online = () => { if (dirtyPosition.current && !document.hidden) flushProgress(); };
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    return () => {
      pause();
      clearInterval(interval);
      clearTimeout(debounceSaveRef.current);
      clearTimeout(displayPctTimer.current);
      displayPctTimer.current = undefined;
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
    };
  }, [flushProgress]);

  // 阅读器是否已发送过本地进度更新（一旦为 true，不再接受服务端覆盖）
  const hasLocalProgressRef = useRef(false);

  // 恢复进度（仅在阅读器尚未产生本地进度时接受服务端数据）
  useEffect(() => {
    if (book?.progress && !hasLocalProgressRef.current) {
      percentageRef.current = book.progress.percentage;
      currentLocationRef.current = book.progress.currentLocation;
      const pct=book.progress.percentage;
      queueMicrotask(()=>setDisplayPercentage(pct));
    }
  }, [book?.progress]);

  const handleProgressUpdate = useCallback((pct: number, loc?: string, extra?: { pageNumber?: number; settingsFingerprint?: string }) => {
    // 存入 ref（零开销，不触发任何重渲染）
    if (document.hidden) return;
    positionVersion.current++;
    dirtyPosition.current = true;
    hasLocalProgressRef.current = true;
    percentageRef.current = pct;
    if (loc) currentLocationRef.current = loc;
    if (extra) progressExtraRef.current = extra;

    // 低频更新进度条 UI（最多 1 次/秒）— 不影响翻页性能
    if (!displayPctTimer.current) {
      displayPctTimer.current = setTimeout(() => {
        displayPctTimer.current = undefined;
        setDisplayPercentage(percentageRef.current);
      }, 1000);
    }

    clearTimeout(debounceSaveRef.current);
    debounceSaveRef.current = setTimeout(() => flushProgress(), 1200);
  }, [flushProgress]);

  const handleToggleToolbar = useCallback(() => {
    if(!shouldAutoHide){setShowSidebar(null);return;}
    setShowToolbar(prev => {
      const next = !prev;
      if (next && shouldAutoHide) {
        // 显示时启动自动隐藏
        if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = setTimeout(() => {
          if (!showSidebar) setShowToolbar(false);
        }, 3000);
      }
      return next;
    });
    if (showSidebar) setShowSidebar(null);
  }, [showSidebar, shouldAutoHide]);

  // 导航函数 ref（由 EpubReaderView 注册，侧边栏高亮点击时调用）
  const navigateToRef = useRef<((loc: string) => void) | null>(null);
  const handleRegisterNavigate = useCallback((fn: (loc: string) => void) => {
    navigateToRef.current = fn;
  }, []);

  const [bookmarkStatus, setBookmarkStatus] = useState('');
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  async function savePosition() {
    if (!book || bookmarkBusy) return;
    const pdf = format === 'pdf';
    const location = currentLocationRef.current || book.progress?.currentLocation ||
      (isEpub ? 'anchor:0:0:0' : pdf ? '1' : '0');
    if (bookmarks.some((b) => b.location === location)) {
      setBookmarkStatus('这里已有书签');
      return;
    }
    let snippet;
    if (isEpub) {
      snippet = deserializeAnchor(location).anchor?.textSnippet;
    } else if (location.startsWith('char:') || Number(location) === 0) {
      const offset = Number(location.slice(5));
      snippet = book.personalText?.slice(offset, offset + 28).trim();
    } else if (Number(location) >= 100) {
      snippet = '文末';
    }
    const title = pdf ? '第 ' + location + ' 页' : Math.floor(percentageRef.current) + '% · ' + (snippet || book.title);
    setBookmarkBusy(true);
    try {
      await addBookmark({ bookId: id, location, title });
      await mutateBookmarks();
      setBookmarkStatus('书签已保存');
    } catch {
      setBookmarkStatus('未能保存，请重试');
    } finally {
      setBookmarkBusy(false);
    }
  }

  const handleAddHighlight = useCallback(async (text: string, location: string, color?: string, note?: string) => {
    const created = await addHighlight({ bookId: id, text, location, color, note });
    mutateHighlights();
    return created?.id;
  }, [id, addHighlight, mutateHighlights]);

  const handleUpdateHighlight = useCallback(async (hlId: string, data: { color?: string; note?: string }) => {
    await updateHighlight({ id: hlId, ...data });
    mutateHighlights();
  }, [updateHighlight, mutateHighlights]);

  const confirm = useConfirm();
  const [deleting, setDeleting] = useState('');
  const [deleteFailed, setDeleteFailed] = useState('');
  const handleDeleteHighlight = useCallback(async (hlId: string) => {
    if (deleting || !(await confirm(deleteHighlightPrompt))) return false;
    setDeleting(hlId);
    setDeleteFailed('');
    try {
      await deleteHighlight({ id: hlId });
      await mutateHighlights(items => items?.filter(item => item.id !== hlId), { revalidate: false });
      return true;
    } catch {
      setDeleteFailed(hlId);
      return false;
    } finally {
      setDeleting('');
    }
  }, [confirm, deleting, deleteHighlight, mutateHighlights]);

  // ---- 设置管理 ----
  // 使用 local state 作为主控源，解耦 SWR 依赖。
  // 好处：
  // 1. 不依赖 SWR 加载完成 → 页面打开即可使用默认设置
  // 2. 不依赖登录/API → 未登录用户设置也能生效
  // 3. 按钮/滑块操作立即生效，无需等 SWR cache 更新
  const DEFAULT_SETTINGS: ReadingSettingsData = {
    id: '', fontSize: 16, fontFamily: 'system', lineHeight: 1.8, theme: 'light', pageWidth: 800,
  };

  const [localSettings, setLocalSettings] = useState<ReadingSettingsData>(DEFAULT_SETTINGS);
  const readerSettings = localSettings;
  const settingsInitialized = useRef(false);
  const [settingsFailed,setSettingsFailed]=useState(false);
  const unsent=useRef<Partial<ReadingSettingsData>>({});
  const sliderTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 从服务器初始化一次（displaySettings + readerSettings 同步更新）
  useEffect(() => {
    if (settings && !settingsInitialized.current) {
      settingsInitialized.current = true;
      queueMicrotask(()=>{setLocalSettings(settings)});
    }
  }, [settings]);

  // 显示用的设置 = local state（始终有值，不会是 null）
  const displaySettings = localSettings;

  // Keep all changed fields when adjusting several sliders in quick succession.
  const flushSettings=useCallback(async()=>{
    clearTimeout(sliderTimerRef.current);
    const patch=unsent.current;
    if(!Object.keys(patch).length)return;
    unsent.current={};
    try {
      await saveSettings(patch);
      setSettingsFailed(false);
      void mutateSettings();
    } catch {
      unsent.current={...patch,...unsent.current};
      setSettingsFailed(true);
    }
  },[saveSettings,mutateSettings]);
  const handleSettingsChange = useCallback((key:string, value:number|string, defer=false)=>{
    const patch = { [key]: value };
    settingsInitialized.current=true;
    setLocalSettings(prev=>({...prev,...patch}));
    Object.assign(unsent.current,patch);
    clearTimeout(sliderTimerRef.current);
    if(defer) sliderTimerRef.current=setTimeout(flushSettings,350);
    else void flushSettings();
  },[flushSettings]);
  useEffect(()=>{
    const save=()=>{void flushSettings()};
    window.addEventListener('pagehide',save);
    return ()=>{
      window.removeEventListener('pagehide',save);
      save();
    }
  },[flushSettings]);

  // 不使用 early return：始终渲染完整页面结构 + 遮罩层。
  // Early return 会导致 DOM 卸载/挂载产生绘制间隙（白色闪烁）。
  const readerTheme = localSettings.theme || 'light';
  const proxyUrl = book ? `/api/library/file?id=${id}` : '';
  const isUnsupportedFormat = book ? (['mobi', 'azw3'].includes(format) && !book.readableUrl) : false;

  // 整体是否就绪：书籍数据加载完 + EPUB 渲染到正确位置
  useEffect(() => {
    if (!readerReady || !book || !isEpub) return;
    const note = new URLSearchParams(window.location.search).get('note');
    const target = book.highlights.find(h=>h.id===note);
    if (target) navigateToRef.current?.(target.location);
  }, [readerReady, book, isEpub]);
  const showContent = !!book && !isLoading;
  const showEpubOverlay = isEpub && !readerReady;

  return (
    <div
      ref={containerElRef} data-immersive="" data-reading-theme={readerTheme}
      className={`fixed inset-0 z-50 overflow-hidden ${
        readerTheme === 'dark' ? 'text-[#e1e3e7]' :
        readerTheme === 'sepia' ? 'text-[#5b4636]' :
        'text-[#192634]'
      }`}
      style={{
        background: readerTheme === 'dark'
          ? 'radial-gradient(ellipse at 50% 45%, #1a2431 0%, #141e29 65%, #121b26 100%)'
          : readerTheme === 'sepia'
          ? 'radial-gradient(ellipse at 50% 45%, #e5d9c0 0%, #ddd0b4 65%, #d4c5a5 100%)'
          : 'radial-gradient(ellipse at 50% 45%, #fffefa 0%, #faf8f3 65%, #f8f6f0 100%)'
      }}
    >
      {edition && (
        <CollectionStudio
          userId={edition}
          source={{ kind: 'book', id }}
          close={() => setEdition(null)}
          onSaved={() => { void refreshBook(); }}
        />
      )}
      {/* 阅读区域 — 占满全屏 */}
      <div className="absolute inset-0" onClick={handleToggleToolbar}>
          {showContent && isUnsupportedFormat && (
            <div className="flex items-center justify-center h-full" onClick={(e) => e.stopPropagation()}>
              <div className="text-center max-w-sm px-4">
                <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <h3 className="text-lg font-bold mb-2">暂不支持在线阅读</h3>
                <p className="text-sm opacity-60 mb-4">
                  {book!.format.toUpperCase()} 格式需要安装 Calibre 进行转换。
                  请将有权使用的内容转换为文字版 EPUB 或 PDF 后，重新导入私人书架。
                </p>
              </div>
            </div>
          )}
          {showContent && isEpub && (
            <EpubReaderView
              key={id}
              bookId={id}
              initialLocation={book.progress?.currentLocation || undefined}
              navigationDisabled={!!showSidebar || !!edition || returning}
              settings={readerSettings}
              highlights={highlights}
              onProgressUpdate={handleProgressUpdate}
              onAddHighlight={handleAddHighlight}
              onUpdateHighlight={handleUpdateHighlight}
              onDeleteHighlight={handleDeleteHighlight}
              onReady={handleReaderReady}
              onRegisterNavigate={handleRegisterNavigate}
            />
          )}
          {showContent && format === 'pdf' && (
            <PdfReaderView
              key={id}
              register={handleRegisterNavigate}
              bookId={id}
              initialPage={book!.progress?.currentLocation ? parseInt(book!.progress.currentLocation) : undefined}
              settings={readerSettings}
              onProgressUpdate={handleProgressUpdate}
            />
          )}
          {showContent && book.isPrivate && format !== 'pdf' && !isEpub && <PersonalReader book={book} highlights={highlights} settings={readerSettings} add={handleAddHighlight} progress={handleProgressUpdate} register={handleRegisterNavigate}/>}
          {showContent && !book.isPrivate && ['txt', 'md', 'html', 'markdown'].includes(format) && (
            <HtmlReaderView
              url={proxyUrl}
              format={format}
              initialScrollPercent={book!.progress?.percentage}
              settings={readerSettings}
              onProgressUpdate={handleProgressUpdate}
            />
          )}
      </div>

      {/* 顶部工具栏 — 浮动在阅读区域上方 */}
      <div
        onPointerDown={resetAutoHide}
        className={`absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 sm:px-5 h-14 transition-all duration-300 backdrop-blur-xl ${
          toolbarVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'
        } ${
          readerTheme === 'dark'
            ? 'bg-[#172330]/90 border-b border-white/6'
            : readerTheme === 'sepia'
            ? 'bg-[#e8dcc4]/75 border-b border-[#c9b894]/25'
            : 'bg-[#fffefa]/90 border-b border-[#bcc0c6]/20'
        }`}
        style={{
          boxShadow: readerTheme === 'dark'
            ? '0 1px 12px rgba(0,0,0,0.25)'
            : '0 1px 12px rgba(120,100,70,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-1">
          <button
            aria-label="返回私人书架" onClick={returnToShelf} disabled={returning} aria-busy={returning}
            className={`p-3 rounded-full shrink-0 transition-colors ${
              readerTheme === 'dark' ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
          >
            {returning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <span
            className="text-sm font-medium truncate max-w-[22vw] sm:max-w-md opacity-80"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            {book?.title}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {book?.contents && <button className="rounded-full p-3" title="导出和编辑文集" aria-label="导出和编辑文集" onClick={()=>{setShowSidebar(null);setEdition(book.userId)}}><BookDown size={17}/></button>}
          {([
            { key: 'toc', icon: List, title: '目录' },
            { key: 'bookmarks', icon: Bookmark, title: '书签' },
            { key: 'highlights', icon: Highlighter, title: '划线笔记' },
            { key: 'settings', icon: Settings, title: '设置' },
          ] as const).map(({ key, icon: Icon, title }) => (
            <button
              key={key}
              hidden={(book?.isPrivate && !contents.length && key==='toc') || (format==='pdf' && key==='highlights')}
              onClick={() => {setBookmarkStatus('');setShowSidebar(showSidebar === key ? null : key)}}
              className={`p-3 rounded-full transition-colors ${
                showSidebar === key
                  ? 'bg-primary/10 text-primary'
                  : readerTheme === 'dark' ? 'hover:bg-white/10 opacity-70' : 'hover:bg-black/5 opacity-60'
              }`}
              aria-label={title} aria-pressed={showSidebar===key} title={title}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
          <button
            onClick={toggleFullscreen}
            className={`p-3 rounded-full transition-colors hidden sm:flex items-center justify-center ${
              readerTheme === 'dark' ? 'hover:bg-white/10 opacity-70' : 'hover:bg-black/5 opacity-60'
            }`}
            title={isFullscreen ? '退出全屏 (F)' : '沉浸阅读 (F)'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 侧边栏 — 移动端全屏覆盖，桌面端侧栏 */}
      {showSidebar && (
        <>
          {/* 移动端遮罩层 */}
          <div
            className="fixed inset-0 bg-black/40 z-40 sm:hidden"
            onClick={() => setShowSidebar(null)}
          />
          <div
            className={`
              fixed inset-y-0 right-0 w-[85vw] max-w-80 z-50
              border-l shrink-0 flex flex-col overflow-hidden backdrop-blur-xl
              ${
                readerTheme === 'dark' ? 'bg-[#172330]/95 border-white/6' :
                readerTheme === 'sepia' ? 'bg-[#e8dcc4]/95 border-[#c9b894]/25' :
                'bg-[#fffefa]/95 border-[#bcc0c6]/20'
              }
            `}
            style={{
              boxShadow: readerTheme === 'dark'
                ? '-4px 0 24px rgba(0,0,0,0.3)'
                : '-4px 0 24px rgba(120,100,70,0.08)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-inherit">
              <span className="text-sm font-bold">
                {showSidebar === 'toc' && '目录'}
                {showSidebar === 'bookmarks' && '书签'}
                {showSidebar === 'highlights' && '划线笔记'}
                {showSidebar === 'settings' && '阅读设置'}
              </span>
              <button onClick={() => setShowSidebar(null)} aria-label="关闭侧栏" className="p-2.5 rounded-full hover:bg-black/5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              {showSidebar === 'bookmarks' && (
                <div className="space-y-2">
                  {(book?.isPrivate || isEpub) && <button type="button" className="inkButton w-full" onClick={savePosition} disabled={bookmarkBusy}><Bookmark size={15}/>在这里加书签</button>}
                  {bookmarkStatus && <p role="status" className="text-xs py-2">{bookmarkStatus}</p>}
                  {bookmarks.length === 0 ? (
                    <p className="text-sm text-center py-8 opacity-50">暂无书签</p>
                  ) : (
                    bookmarks.map((bm) => (
                      <div key={bm.id} className="p-3 rounded-lg bg-black/5 text-sm">
                        <div className="flex items-center justify-between mb-1">
                          <button className="font-medium truncate text-left flex-1 py-1" onClick={()=>{navigateToRef.current?.(bm.location);setShowSidebar(null)}}>{bm.title || '未命名书签'}</button>
                          <button
                            aria-label={'删除书签 '+(bm.title||'')}
                            onClick={async () => {
                              try { await deleteBookmark({ id: bm.id }); await mutateBookmarks(); setBookmarkStatus('书签已删除'); }
                              catch { setBookmarkStatus('未能删除，请重试'); }
                            }}
                            className="text-red-400 hover:text-red-500 p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        {bm.note && <p className="text-xs opacity-60">{bm.note}</p>}
                      </div>
                    ))
                  )}
                </div>
              )}

              {showSidebar === 'highlights' && (
                <div className="space-y-3">
                  {highlights.length === 0 ? (
                    <div className="text-center py-10">
                      <Highlighter className="w-8 h-8 mx-auto mb-3 opacity-20" />
                      <p className="text-sm opacity-50 mb-1">暂无划线笔记</p>
                      <p className="text-[11px] opacity-30">选中文字后可添加高亮和笔记</p>
                    </div>
                  ) : (
                    <>
                      {/* 统计 */}
                      <div className={`flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 ${
                        readerTheme === 'dark' ? 'bg-white/4' :
                        readerTheme === 'sepia' ? 'bg-[#c9b894]/10' :
                        'bg-black/3'
                      }`}>
                        <div className="flex items-center gap-4 text-[12px]">
                          <div className="flex items-center gap-1.5">
                            <Highlighter className="w-3.5 h-3.5 opacity-40" />
                            <span style={{ opacity: 0.55 }}>
                              <strong className="font-semibold" style={{ opacity: 0.85 }}>{highlights.length}</strong> 条划线
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-40">
                              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                            <span style={{ opacity: 0.55 }}>
                              <strong className="font-semibold" style={{ opacity: 0.85 }}>{highlights.filter(h => h.note).length}</strong> 条笔记
                            </span>
                          </div>
                        </div>
                      </div>

                      <Link className="inkButton w-full my-3" href={'/library/notes?book='+id}>整理这本书的笔记 ↗</Link>
                      {/* 高亮列表 */}
                      {highlights.map((hl) => {
                        const colorHex =
                          hl.color === 'yellow' ? '#eab308' :
                          hl.color === 'green' ? '#22c55e' :
                          hl.color === 'blue' ? '#3b82f6' :
                          hl.color === 'pink' ? '#ec4899' : '#a855f7';
                        return (
                          <div
                            key={hl.id}
                            className={`group rounded-xl transition-all cursor-pointer ${
                              readerTheme === 'dark' ? 'bg-white/4 hover:bg-white/[0.07]' :
                              readerTheme === 'sepia' ? 'bg-[#c9b894]/8 hover:bg-[#c9b894]/[0.14]' :
                              'bg-black/3 hover:bg-black/6'
                            }`}
                            onClick={() => {
                              if (hl.location === 'detached') return;
                              navigateToRef.current?.(hl.location);
                              setShowSidebar(null);
                            }}
                          >
                            <div className="px-3 pt-3 pb-2">
                              {hl.location === 'detached' && <p className="text-xs opacity-70 mb-2">原文有变动，已保留摘录</p>}
                              {/* 高亮文字 */}
                              <div className="flex items-start gap-2">
                                <div
                                  className="w-[3px] shrink-0 rounded-full self-stretch mt-0.5"
                                  style={{ background: colorHex }}
                                />
                                <p className="flex-1 text-[13px] leading-relaxed line-clamp-3" style={{ opacity: 0.75 }}>
                                  {hl.text}
                                </p>
                              </div>

                              {/* 笔记 */}
                              {hl.note && (
                                <div className={`mt-2 ml-[11px] px-2.5 py-1.5 rounded-lg text-[12px] leading-relaxed ${
                                  readerTheme === 'dark' ? 'bg-white/4' :
                                  readerTheme === 'sepia' ? 'bg-[#c9b894]/8' :
                                  'bg-black/3'
                                }`} style={{ opacity: 0.6 }}>
                                  {hl.note}
                                </div>
                              )}
                            </div>

                            {/* 底部：时间 + 操作 */}
                            <div className="flex items-center justify-between px-3 pb-2">
                              <span className="text-[10px] opacity-25">
                                {new Date(hl.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteHighlight(hl.id);
                                }}
                                className="grid size-10 place-items-center rounded-lg opacity-65 hover:opacity-100 hover:bg-red-500/10 focus-visible:outline-2 focus-visible:opacity-100"
                                title="删除划线" aria-label="删除划线" disabled={!!deleting}
                              >
                                {deleting === hl.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              )}

              {showSidebar === 'settings' && (
                <div className="space-y-7">
                  {settingsFailed && <p role="alert" className="text-sm">阅读设置未同步。<button className="underline" onClick={()=>void flushSettings()}>重新保存</button></p>}
                  {/* ---- 主题选择 ---- */}
                  <div>
                    <div className="text-xs font-semibold tracking-wide opacity-75 mb-3"
                      style={{ fontFamily: 'var(--font-sans)' }}>阅读主题</div>
                    <div className="flex gap-3 justify-center">
                      {[
                        { value: 'light', label: '日光', pageBg: '#fff', textColor: '#141517', outerBg: '#f8f9fb' },
                        { value: 'sepia', label: '暖黄', pageBg: '#f4ecd8', textColor: '#4a3828', outerBg: '#d4c5a5' },
                        { value: 'dark', label: '夜间', pageBg: '#17181b', textColor: '#e1e3e7', outerBg: '#111214' },
                      ].map(({ value, label, pageBg, textColor, outerBg }) => (
                        <button
                          key={value} aria-pressed={displaySettings.theme===value}
                          onClick={() => handleSettingsChange('theme', value)}
                          className={`flex flex-col items-center gap-1.5 transition-all ${
                            displaySettings.theme === value ? 'scale-105' : 'opacity-60 hover:opacity-80'
                          }`}
                        >
                          {/* 迷你书页预览 */}
                          <div
                            className="w-14 h-[72px] rounded-md overflow-hidden relative"
                            style={{
                              background: outerBg,
                              boxShadow: displaySettings.theme === value
                                ? `0 0 0 2px ${value === 'dark' ? '#d69d2a' : '#f1c75f'}, 0 2px 8px rgba(0,0,0,0.15)`
                                : '0 1px 4px rgba(0,0,0,0.1)',
                            }}
                          >
                            <div
                              className="absolute inset-[4px] rounded-sm flex flex-col justify-center items-center gap-[3px] px-1.5"
                              style={{ background: pageBg }}
                            >
                              {[1, 0.7, 0.9, 0.5, 0.8].map((w, i) => (
                                <div key={i} className="rounded-full" style={{
                                  width: `${w * 100}%`, height: '2px',
                                  background: textColor, opacity: 0.25,
                                }} />
                              ))}
                            </div>
                          </div>
                          <span className="text-xs font-medium opacity-90">{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="h-px opacity-[0.06]" style={{ background: 'currentColor' }} />

                  {/* ---- 字号 ---- */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold tracking-wide opacity-75"
                        style={{ fontFamily: 'var(--font-sans)' }}>字号</span>
                      <div className="flex items-baseline gap-1">
                        <span
                          className="text-lg font-bold opacity-60 tabular-nums"
                          style={{
                            fontFamily: 'var(--font-sans)',
                            fontSize: `${Math.min(22, Math.max(14, displaySettings.fontSize))}px`
                          }}
                        >Aa</span>
                        <span className="text-xs opacity-75 tabular-nums ml-1">{displaySettings.fontSize}px</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] opacity-30" style={{ fontFamily: 'var(--font-sans)', fontSize: '11px' }}>A</span>
                      <input
                        type="range" aria-label="字号" min="12" max="28"
                        value={displaySettings.fontSize}
                        onChange={(e) => handleSettingsChange('fontSize', parseInt(e.target.value), true)}
                        className="readingControl flex-1"
                      />
                      <span className="text-sm opacity-30" style={{ fontFamily: 'var(--font-sans)', fontSize: '18px' }}>A</span>
                    </div>
                  </div>

                  {/* ---- 行高 ---- */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold tracking-wide opacity-75"
                        style={{ fontFamily: 'var(--font-sans)' }}>行距</span>
                      <span className="text-xs opacity-75 tabular-nums">{displaySettings.lineHeight}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      {/* 行距预览 */}
                      <div className="flex flex-col gap-[2px] opacity-25">
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                      </div>
                      <input
                        type="range" aria-label="行距" min="1.2" max="2.4" step="0.1"
                        value={displaySettings.lineHeight}
                        onChange={(e) => handleSettingsChange('lineHeight', parseFloat(e.target.value), true)}
                        className="readingControl flex-1"
                      />
                      <div className="flex flex-col gap-[4px] opacity-25">
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                        <div className="w-3 h-[2px] rounded-full bg-current" />
                      </div>
                    </div>
                  </div>

                  {/* ---- 页宽（桌面端） ---- */}
                  <div className="hidden sm:block">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold tracking-wide opacity-75"
                        style={{ fontFamily: 'var(--font-sans)' }}>页面宽度</span>
                      <span className="text-xs opacity-75 tabular-nums">{displaySettings.pageWidth}px</span>
                    </div>
                    <input
                      type="range" aria-label="页面宽度" min="600" max="1200" step="50"
                      value={displaySettings.pageWidth}
                      onChange={(e) => handleSettingsChange('pageWidth', parseInt(e.target.value), true)}
                      className="readingControl w-full"
                    />
                  </div>

                  <div className="h-px opacity-[0.06]" style={{ background: 'currentColor' }} />

                  {/* ---- 字体 ---- */}
                  <div>
                    <div className="text-xs font-semibold tracking-wide opacity-75 mb-3"
                      style={{ fontFamily: 'var(--font-sans)' }}>字体</div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: 'system', label: '系统默认', font: '-apple-system, system-ui, sans-serif' },
                        { value: 'serif', label: '衬线体', font: 'Georgia, "Times New Roman", serif' },
                        { value: 'sans-serif', label: '无衬线', font: '-apple-system, "Segoe UI", sans-serif' },
                        { value: 'mono', label: '等宽体', font: '"SF Mono", "Fira Code", monospace' },
                      ].map(({ value, label, font }) => (
                        <button
                          key={value} aria-pressed={displaySettings.fontFamily===value}
                          onClick={() => handleSettingsChange('fontFamily', value)}
                          className={`py-2.5 px-3 rounded-xl text-xs transition-all ${
                            displaySettings.fontFamily === value
                              ? 'shadow-sm'
                              : 'opacity-75 hover:opacity-95'
                          }`}
                          style={{
                            fontFamily: font,
                            background: displaySettings.fontFamily === value
                              ? (readerTheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)')
                              : 'transparent',
                            border: `1.5px solid ${
                              displaySettings.fontFamily === value
                                ? (readerTheme === 'dark' ? '#d69d2a' : '#f1c75f')
                                : (readerTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)')
                            }`,
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {showSidebar === 'toc' && contents.length > 0 && (
                <nav aria-label={isEpub ? 'EPUB 目录' : '文集目录'}>
                  {contents.map((part, i) => (
                    <button
                      key={i}
                      className="flex gap-3 w-full text-left py-3 border-b border-current/10 hover:opacity-70"
                      onClick={() => {
                        navigateToRef.current?.('char:' + part.offset);
                        setShowSidebar(null);
                      }}
                    >
                      <span className="opacity-60 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                      <span className="break-all">{part.title}</span>
                    </button>
                  ))}
                </nav>
              )}
              {showSidebar === 'toc' && !contents.length && (
                <p className="text-sm text-center py-8 opacity-50">
                  目录将在打开 EPUB 书籍时显示
                </p>
              )}
            </div>
          </div>
          </>
        )}

      {(progressFailed || deleteFailed) && (
        <div className="absolute bottom-20 inset-x-4 z-[60] mx-auto w-fit max-w-[90%] rounded-xl border border-card-border bg-card text-foreground shadow-lg px-4 py-3 text-sm grid gap-2">
          {progressFailed && <p role="alert">阅读进度未同步。
            <button className="underline underline-offset-4" disabled={retrying} onClick={() => {
              if (dirtyPosition.current) { setRetrying(true); flushProgress(); }
            }}>{retrying ? '正在重试…' : '重试同步'}</button>
          </p>}
          {deleteFailed && <p role="alert">划线删除失败。
            <button className="underline underline-offset-4" onClick={() => void handleDeleteHighlight(deleteFailed)}>重试删除</button>
            <button className="ml-3" onClick={()=>setDeleteFailed('')}>关闭</button>
          </p>}
        </div>
      )}

      {/* 底部进度条 — 浮动在阅读区域下方 */}
      <div
        onPointerDown={resetAutoHide}
        className={`absolute bottom-0 left-0 right-0 z-20 px-5 py-3 flex items-center gap-4 transition-all duration-300 backdrop-blur-xl ${
          toolbarVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
        } ${
          readerTheme === 'dark'
            ? 'bg-[#172330]/90 border-t border-white/6'
            : readerTheme === 'sepia'
            ? 'bg-[#e8dcc4]/75 border-t border-[#c9b894]/25'
            : 'bg-[#fffefa]/90 border-t border-[#bcc0c6]/20'
        }`}
        style={{
          boxShadow: readerTheme === 'dark'
            ? '0 -1px 12px rgba(0,0,0,0.25)'
            : '0 -1px 12px rgba(120,100,70,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 h-[3px] rounded-full overflow-hidden"
          style={{
            background: readerTheme === 'dark'
              ? 'rgba(255,255,255,0.08)'
              : 'rgba(0,0,0,0.06)'
          }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${displayPercentage}%`,
              background: readerTheme === 'dark'
                ? 'linear-gradient(90deg, #d69d2a, #b8956e)'
                : 'linear-gradient(90deg, #ffca49, #edb537)'
            }}
          />
        </div>
        <span
          className="text-xs tabular-nums shrink-0 opacity-75"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 500 }}
        >
          {Math.floor(displayPercentage)}%
        </span>
      </div>

      {/* ---- 全屏加载遮罩 ----
        始终在 DOM 中，用 opacity 控制显隐（不做条件挂载/卸载，避免绘制间隙闪烁）。
        覆盖在所有内容之上，直到内容完全就绪。
        - EPUB：等 EpubReaderView 发出 onReady 信号
        - 其他格式：等 showContent
        - 书籍不存在：显示提示
      */}
      <div
        className="fixed inset-0 z-100 flex flex-col items-center justify-center"
        style={{
          background: readerTheme === 'dark'
            ? 'rgb(26,23,20)'
            : readerTheme === 'sepia'
            ? 'rgb(228,216,191)'
            : 'rgb(250,247,242)',
          opacity: (isLoading || !book || showEpubOverlay) ? 1 : 0,
          pointerEvents: (isLoading || !book || showEpubOverlay) ? 'auto' : 'none',
          transition: 'opacity 0.2s ease',
        }}
      >
        {!book && !isLoading ? (
          <div className="text-center">
            <BookOpen className="w-12 h-12 mx-auto mb-4" style={{ opacity: 0.3, color: readerTheme === 'dark' ? '#e1e3e7' : '#1c1e21' }} />
            <h2 className="text-lg font-bold mb-2" style={{ color: readerTheme === 'dark' ? '#e1e3e7' : '#1c1e21' }}>书籍不存在</h2>
            <button aria-label="返回阅读空间" onClick={() => router.push('/library')} className="text-primary text-sm hover:underline">
              返回书架
            </button>
          </div>
        ) : (
          <>
            <Loader2
              className="w-6 h-6 animate-spin mb-3"
              style={{ color: readerTheme === 'dark' ? 'rgba(200,192,184,0.4)' : 'rgba(80,60,30,0.25)' }}
            />
            <span
              className="text-xs"
              style={{
                fontFamily: 'var(--font-sans)',
                letterSpacing: '1px',
                color: readerTheme === 'dark' ? 'rgba(200,192,184,0.4)' : 'rgba(80,60,30,0.25)',
              }}
            >
              {!dataReady ? '正在加载…' : '排版中…'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
