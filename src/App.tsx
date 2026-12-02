import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Globe,
  Grid2x2,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  Printer,
  Rows3,
  X,
} from 'lucide-react';
import {
  BookDocument,
  Chapter,
  DEFAULT_BINDING_SETTINGS,
  GlobalBindingSettings,
  PageFormat,
  PrintOnlyPage,
  ProjectItem,
  SHEET_FORMATS,
  SavedVersion,
  SelectedNode,
  SiteSnapshot,
  appendSnapshotToBook,
  createId,
  normalizeIncomingSnapshot,
} from './types';
import { createPrintOnlyTemplate, createSampleCapturedBook } from './presets';
import { DiscoveredSubpage, extractSiteFromUrl } from './urlExtractor';
import { BookSheetView, buildBookSheets, runPreflightAudit } from './components/BookRenderer';
import { OutlineSidebar } from './components/OutlineSidebar';
import { InspectorPanel } from './components/InspectorPanel';
import { ImportModal } from './components/ImportModal';

const STORAGE_ACTIVE_KEY = 'folio_active_book_v2';
const STORAGE_VERSIONS_KEY = 'folio_saved_versions_v2';

function loadInitialBook(): BookDocument | null {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BookDocument;
      if (parsed && parsed.snapshot && Array.isArray(parsed.snapshot.chapters)) {
        return {
          ...parsed,
          bindingSettings: {
            ...DEFAULT_BINDING_SETTINGS,
            ...parsed.bindingSettings,
          },
          snapshot: normalizeIncomingSnapshot(parsed.snapshot),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadSavedVersions(): SavedVersion[] {
  try {
    const raw = localStorage.getItem(STORAGE_VERSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export default function App() {
  const [doc, setDoc] = useState<BookDocument | null>(() => loadInitialBook());
  const [discoveredLinks, setDiscoveredLinks] = useState<DiscoveredSubpage[]>([]);
  const [savedVersions, setSavedVersions] = useState<SavedVersion[]>(() => loadSavedVersions());
  const [selected, setSelected] = useState<SelectedNode>({ type: 'cover' });
  const [viewMode, setViewMode] = useState<'continuous' | 'flatplan'>('continuous');
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualZoom, setManualZoom] = useState<number>(0.78);
  const [canvasWidth, setCanvasWidth] = useState<number>(860);

  const [importModalState, setImportModalState] = useState<{
    open: boolean;
    tab: 'url' | 'spa-fallback' | 'versions';
  }>({ open: false, tab: 'url' });
  const [showPrintGuide, setShowPrintGuide] = useState(false);

  // Direct URL Start Desk state (when no site imported yet)
  const [deskUrl, setDeskUrl] = useState('');
  const [deskLoading, setDeskLoading] = useState(false);
  const [deskLoadingStep, setDeskLoadingStep] = useState('');
  const [deskError, setDeskError] = useState<string | null>(null);
  const [deskSpaWarning, setDeskSpaWarning] = useState(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const sheets = useMemo(() => (doc ? buildBookSheets(doc) : []), [doc]);
  const preflightIssues = useMemo(() => (doc ? runPreflightAudit(doc) : []), [doc]);
  const activeFormat: PageFormat = doc?.bindingSettings.pageFormat || '16:9';
  const dims = SHEET_FORMATS[activeFormat];

  // Persist active book & saved versions to localStorage
  useEffect(() => {
    try {
      if (doc) {
        localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(doc));
      } else {
        localStorage.removeItem(STORAGE_ACTIVE_KEY);
      }
    } catch {
      // Ignore quota exceeded
    }
  }, [doc]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VERSIONS_KEY, JSON.stringify(savedVersions));
    } catch {
      // ignore
    }
  }, [savedVersions]);

  // Dynamically load original website's webfont stylesheets so fonts render verbatim
  useEffect(() => {
    const existingLinks = Array.from(
      document.querySelectorAll('link[data-folio-site-font="true"]')
    );
    existingLinks.forEach((el) => el.remove());

    const fontUrls = doc?.snapshot.designDNA.fontStylesheets || [];
    for (const href of fontUrls) {
      if (!href.startsWith('https://')) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute('data-folio-site-font', 'true');
      document.head.appendChild(link);
    }
  }, [doc?.snapshot.designDNA.fontStylesheets]);

  // Dynamically inject @page CSS rule for exact vector PDF page dimensions
  useEffect(() => {
    const styleId = 'folio-dynamic-print-page';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const { widthMm, heightMm } = SHEET_FORMATS[activeFormat];
    styleEl.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`;
  }, [activeFormat]);

  // Track center canvas viewport width for seamless responsive paper fit
  useEffect(() => {
    const el = canvasViewportRef.current;
    if (!el) return;
    const updateWidth = () => setCanvasWidth(el.clientWidth);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  const effectiveScale = useMemo(() => {
    if (zoomMode === 'manual') return manualZoom;
    const availableW = Math.max(320, canvasWidth - 88);
    const maxAllowed = activeFormat === 'A4' ? 0.78 : 0.92;
    return Math.min(maxAllowed, Math.max(0.36, availableW / dims.widthPx));
  }, [zoomMode, manualZoom, canvasWidth, dims.widthPx, activeFormat]);

  const handleSelectAndScroll = (node: SelectedNode, forceContinuous = false) => {
    setSelected(node);
    if (forceContinuous && viewMode === 'flatplan') {
      setViewMode('continuous');
    }
    requestAnimationFrame(() => {
      const targetSheet = sheets.find(
        (s) => s.nodeType === node.type && (node.id ? s.nodeId === node.id : true)
      );
      if (targetSheet) {
        const el = sheetRefs.current[targetSheet.sheetId];
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleReplaceWithSnapshot = (
    snapshot: SiteSnapshot,
    sourceLabel: string,
    discovered?: DiscoveredSubpage[]
  ) => {
    setDoc({
      id: createId('book'),
      versionName: `${snapshot.siteTitle} · 原貌装帧`,
      sourceLabel,
      snapshot,
      coverVisible: true,
      aboutVisible: true,
      tocVisible: true,
      colophonVisible: true,
      printOnlyPages: [],
      bindingSettings: {
        ...DEFAULT_BINDING_SETTINGS,
        pageFormat: activeFormat,
      },
    });
    setDiscoveredLinks(discovered || []);
    setSelected({ type: 'cover' });
    setViewMode('continuous');
  };

  const handleAppendSnapshot = (incoming: SiteSnapshot, discovered?: DiscoveredSubpage[]) => {
    if (discovered && discovered.length > 0) {
      setDiscoveredLinks((prev) => {
        const seen = new Set(prev.map((d) => d.url));
        const merged = [...prev];
        for (const item of discovered) {
          if (!seen.has(item.url)) {
            seen.add(item.url);
            merged.push(item);
          }
        }
        return merged.slice(0, 14);
      });
    }
    setDoc((prev) => {
      if (!prev) {
        return {
          id: createId('book'),
          versionName: `${incoming.siteTitle} · 原貌装帧`,
          sourceLabel: incoming.url
            ? `原站直出 · ${incoming.url.replace(/^https?:\/\//, '')}`
            : '已导入网页快照',
          snapshot: incoming,
          coverVisible: true,
          aboutVisible: true,
          tocVisible: true,
          colophonVisible: true,
          printOnlyPages: [],
          bindingSettings: { ...DEFAULT_BINDING_SETTINGS },
        };
      }
      return appendSnapshotToBook(prev, incoming);
    });
  };

  const handleDeskUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = deskUrl.trim();
    if (!target) {
      setDeskError('请输入你的作品集网页链接，例如 https://username.github.io/portfolio');
      return;
    }
    setDeskError(null);
    setDeskSpaWarning(false);
    setDeskLoading(true);
    try {
      const result = await extractSiteFromUrl(target, (step) => setDeskLoadingStep(step));
      if (result.isLikelyClientSpa) {
        setDeskSpaWarning(true);
        setDeskError(
          '已连接到该网址，但检测到网页正文依赖客户端 JS 动态渲染（初始 HTML 无正文）。点击下方可使用动态 SPA 备用抓取。'
        );
        return;
      }
      const hostLabel = result.snapshot.url.replace(/^https?:\/\//, '');
      handleReplaceWithSnapshot(result.snapshot, `原站直出 · ${hostLabel}`, result.discoveredLinks);
      setDeskUrl('');
    } catch (err) {
      setDeskError(err instanceof Error ? err.message : '读取网页失败，请确认链接可公开访问。');
    } finally {
      setDeskLoading(false);
      setDeskLoadingStep('');
    }
  };

  const updateDoc = (updater: (prev: BookDocument) => BookDocument) => {
    setDoc((prev) => (prev ? updater(prev) : prev));
  };

  const handleUpdateBinding = (patch: Partial<GlobalBindingSettings>) => {
    updateDoc((prev) => ({
      ...prev,
      bindingSettings: { ...prev.bindingSettings, ...patch },
    }));
  };

  const handleToggleCorePage = (
    page: 'coverVisible' | 'aboutVisible' | 'tocVisible' | 'colophonVisible'
  ) => {
    updateDoc((prev) => ({ ...prev, [page]: !prev[page] }));
  };

  const handleToggleChapterVisible = (chapterId: string) => {
    updateDoc((prev) => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        chapters: prev.snapshot.chapters.map((c) =>
          c.id === chapterId ? { ...c, visible: !c.visible } : c
        ),
      },
    }));
  };

  const handleToggleProjectVisible = (projectId: string) => {
    updateDoc((prev) => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        projects: prev.snapshot.projects.map((p) =>
          p.id === projectId ? { ...p, visible: !p.visible } : p
        ),
      },
    }));
  };

  const handleTogglePrintOnlyVisible = (pageId: string) => {
    updateDoc((prev) => ({
      ...prev,
      printOnlyPages: prev.printOnlyPages.map((p) =>
        p.id === pageId ? { ...p, visible: !p.visible } : p
      ),
    }));
  };

  const handleMoveChapter = (chapterId: string, dir: -1 | 1) => {
    updateDoc((prev) => {
      const list = [...prev.snapshot.chapters];
      const idx = list.findIndex((c) => c.id === chapterId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, snapshot: { ...prev.snapshot, chapters: list } };
    });
  };

  const handleReorderChapters = (sourceId: string, targetId: string) => {
    updateDoc((prev) => {
      const list = [...prev.snapshot.chapters];
      const from = list.findIndex((c) => c.id === sourceId);
      const to = list.findIndex((c) => c.id === targetId);
      if (from < 0 || to < 0 || from === to) return prev;
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      return { ...prev, snapshot: { ...prev.snapshot, chapters: list } };
    });
  };

  const handleMoveProject = (projectId: string, dir: -1 | 1) => {
    updateDoc((prev) => {
      const proj = prev.snapshot.projects.find((p) => p.id === projectId);
      if (!proj) return prev;
      const siblings = prev.snapshot.projects.filter((p) => p.chapterId === proj.chapterId);
      const localIdx = siblings.findIndex((p) => p.id === projectId);
      const targetLocal = localIdx + dir;
      if (targetLocal < 0 || targetLocal >= siblings.length) return prev;
      const swapWith = siblings[targetLocal];

      const list = [...prev.snapshot.projects];
      const idxA = list.findIndex((p) => p.id === proj.id);
      const idxB = list.findIndex((p) => p.id === swapWith.id);
      [list[idxA], list[idxB]] = [list[idxB], list[idxA]];
      return { ...prev, snapshot: { ...prev.snapshot, projects: list } };
    });
  };

  const handleMoveProjectToChapter = (
    projectId: string,
    targetChapterId: string,
    beforeProjectId?: string
  ) => {
    updateDoc((prev) => {
      const list = [...prev.snapshot.projects];
      const idx = list.findIndex((p) => p.id === projectId);
      if (idx < 0) return prev;
      const [moved] = list.splice(idx, 1);
      const updated = { ...moved, chapterId: targetChapterId };
      if (beforeProjectId) {
        const beforeIdx = list.findIndex((p) => p.id === beforeProjectId);
        if (beforeIdx >= 0) {
          list.splice(beforeIdx, 0, updated);
          return { ...prev, snapshot: { ...prev.snapshot, projects: list } };
        }
      }
      list.push(updated);
      return { ...prev, snapshot: { ...prev.snapshot, projects: list } };
    });
  };

  const handleAddChapter = () => {
    if (!doc) return;
    const newCh: Chapter = {
      id: createId('ch'),
      titleZh: `新章节 ${doc.snapshot.chapters.length + 1}`,
      titleEn: `Chapter ${String(doc.snapshot.chapters.length + 1).padStart(2, '0')}`,
      statement: '在此撰写本章节的策展脉络与研究线索。',
      visible: true,
    };
    updateDoc((prev) => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        chapters: [...prev.snapshot.chapters, newCh],
      },
    }));
    setSelected({ type: 'chapter', id: newCh.id });
  };

  const handleDeleteChapter = (chapterId: string) => {
    updateDoc((prev) => {
      const remaining = prev.snapshot.chapters.filter((c) => c.id !== chapterId);
      if (remaining.length === 0) return prev;
      const fallbackId = remaining[0].id;
      return {
        ...prev,
        snapshot: {
          ...prev.snapshot,
          chapters: remaining,
          projects: prev.snapshot.projects.map((p) =>
            p.chapterId === chapterId ? { ...p, chapterId: fallbackId } : p
          ),
        },
      };
    });
    if (selected.type === 'chapter' && selected.id === chapterId) {
      setSelected({ type: 'toc' });
    }
  };

  const handleAddPrintOnlyPage = (kind: 'cv' | 'cover-letter') => {
    const page = createPrintOnlyTemplate(kind);
    updateDoc((prev) => ({
      ...prev,
      printOnlyPages: [...prev.printOnlyPages, page],
    }));
    setSelected({ type: 'print-only', id: page.id });
  };

  const handleDeletePrintOnlyPage = (pageId: string) => {
    updateDoc((prev) => ({
      ...prev,
      printOnlyPages: prev.printOnlyPages.filter((p) => p.id !== pageId),
    }));
    if (selected.type === 'print-only' && selected.id === pageId) {
      setSelected({ type: 'cover' });
    }
  };

  const handleSaveVersion = (name: string) => {
    if (!doc) return;
    const entry: SavedVersion = {
      id: createId('ver'),
      name,
      savedAt: new Date().toISOString(),
      pageCount: sheets.length,
      doc: structuredClone(doc),
    };
    setSavedVersions((prev) => [entry, ...prev]);
  };

  const handleLoadVersion = (ver: SavedVersion) => {
    setDoc(structuredClone(ver.doc));
    setSelected({ type: 'cover' });
  };

  const handleDeleteVersion = (id: string) => {
    setSavedVersions((prev) => prev.filter((v) => v.id !== id));
  };

  const handleExecutePrint = () => {
    setShowPrintGuide(false);
    setTimeout(() => {
      window.print();
    }, 120);
  };

  return (
    <>
      <div className="no-print h-screen w-screen flex flex-col overflow-hidden bg-[#F2F1EE] text-[#1A1917]">
        {/* Top Bar: Strictly 3 Zones */}
        <header className="h-[54px] shrink-0 px-6 bg-[#FAF9F7] border-b border-[#E2E0DA] flex items-center justify-between gap-8">
          <span
            className="text-[19px] font-semibold tracking-[0.06em] text-[#1A1917] whitespace-nowrap shrink-0"
            style={{ fontFamily: '"Cormorant Garamond", "Noto Serif SC", serif' }}
          >
            FOLIO
          </span>

          <nav className="flex items-center gap-7 text-[13px] font-medium text-[#6E6B64]">
            <button
              type="button"
              onClick={() => setImportModalState({ open: true, tab: 'url' })}
              className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
            >
              输入网页链接
            </button>
            <button
              type="button"
              onClick={() => setImportModalState({ open: true, tab: 'spa-fallback' })}
              className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
            >
              动态页备用导入
            </button>
            <button
              type="button"
              onClick={() => setImportModalState({ open: true, tab: 'versions' })}
              className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
            >
              投递版本 ({savedVersions.length})
            </button>
            {doc && (
              <button
                type="button"
                onClick={() => {
                  setDoc(null);
                  setDiscoveredLinks([]);
                }}
                className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
              >
                返回链接入口
              </button>
            )}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={!doc}
              onClick={() => setShowPrintGuide(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-[12.5px] font-medium text-[#FAF9F7] bg-[#1A1917] hover:bg-[#302E2B] disabled:opacity-35 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>导出矢量 PDF</span>
            </button>
          </div>
        </header>

        {/* Main Workspace: Direct URL Input Desk OR Full 3-Column Binder */}
        {!doc ? (
          <main className="flex-1 overflow-y-auto studio-scroll px-6 py-16 flex items-start justify-center">
            <div className="w-full max-w-[700px] bg-[#FAF9F7] border border-[#E2E0DA] rounded-lg p-8 md:p-10 space-y-7 book-sheet-thumb-elevation">
              <div className="space-y-3">
                <h1
                  className="text-[30px] font-semibold tracking-tight text-[#1A1917] leading-snug"
                  style={{
                    fontFamily: '"Noto Serif SC", "Cormorant Garamond", serif',
                    textWrap: 'balance',
                  }}
                >
                  输入作品集网页链接，原貌装订为矢量 PDF
                </h1>
                <p className="text-[13.5px] text-[#5C5952] leading-relaxed">
                  不套用任何深色或浅色模板。直接读取并复制你原网站的背景色、字色、Web 字体、行高、圆角与分块排版规则，仅针对不适合 PDF 阅读的部分（悬浮导航、跨页腰斩、竖图孤立、视频静帧）做必要微创修复。
                </p>
              </div>

              <form onSubmit={handleDeskUrlSubmit} className="space-y-3.5">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Globe className="w-4 h-4 text-[#85827A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={deskUrl}
                      onChange={(e) => {
                        setDeskUrl(e.target.value);
                        setDeskError(null);
                        setDeskSpaWarning(false);
                      }}
                      placeholder="https://your-name.github.io/portfolio"
                      className="w-full pl-10 pr-4 py-3 text-[13.5px] bg-white border border-[#DCDAD3] rounded-md text-[#1A1917] focus:outline-none focus:border-[#1A1917]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={deskLoading}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 text-[13px] font-medium text-white bg-[#1A1917] hover:bg-[#302E2B] disabled:opacity-55 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {deskLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>解析中…</span>
                      </>
                    ) : (
                      <>
                        <span>读取网页并装帧</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                {deskLoading && (
                  <div className="text-[12px] text-[#6E6B64] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{deskLoadingStep || '正在读取目标网页与样式表…'}</span>
                  </div>
                )}

                {deskError && (
                  <div className="text-[12px] text-[#B84A27] bg-[#FDF2EE] border border-[#F2CFC2] px-3.5 py-2.5 rounded space-y-2">
                    <div>{deskError}</div>
                    {deskSpaWarning && (
                      <button
                        type="button"
                        onClick={() => setImportModalState({ open: true, tab: 'spa-fallback' })}
                        className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 text-[#1A1917]"
                      >
                        <span>打开动态 SPA 备用抓取</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </form>

              <div className="pt-5 border-t border-[#E2E0DA] flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#6E6B64]">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setImportModalState({ open: true, tab: 'spa-fallback' })}
                    className="hover:text-[#1A1917] underline underline-offset-4 transition-colors"
                  >
                    纯前端动态 SPA 页面？使用备用抓取
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDoc(createSampleCapturedBook());
                    setSelected({ type: 'cover' });
                  }}
                  className="hover:text-[#1A1917] underline underline-offset-4 transition-colors"
                >
                  先载入一份演示样本查看装帧台
                </button>
              </div>
            </div>
          </main>
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Left Column: Book Outline (260px) */}
            <OutlineSidebar
              doc={doc}
              sheets={sheets}
              selected={selected}
              onSelect={(node) => handleSelectAndScroll(node)}
              onToggleCorePage={handleToggleCorePage}
              onToggleChapterVisible={handleToggleChapterVisible}
              onToggleProjectVisible={handleToggleProjectVisible}
              onTogglePrintOnlyVisible={handleTogglePrintOnlyVisible}
              onMoveChapter={handleMoveChapter}
              onReorderChapters={handleReorderChapters}
              onMoveProject={handleMoveProject}
              onMoveProjectToChapter={handleMoveProjectToChapter}
              onAddChapter={handleAddChapter}
              onDeleteChapter={handleDeleteChapter}
              onAddPrintOnlyPage={handleAddPrintOnlyPage}
              onDeletePrintOnlyPage={handleDeletePrintOnlyPage}
            />

            {/* Center Column: Live Print Canvas */}
            <main className="flex-1 min-w-0 flex flex-col bg-[#F2F1EE]">
              <div className="h-[46px] shrink-0 px-5 bg-[#F6F5F2] border-b border-[#E2E0DA] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="inline-flex items-center p-0.5 bg-[#E8E6E0] rounded-md shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewMode('continuous')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
                        viewMode === 'continuous'
                          ? 'bg-white text-[#1A1917] shadow-xs'
                          : 'text-[#6E6B64] hover:text-[#1A1917]'
                      }`}
                    >
                      <Rows3 className="w-3.5 h-3.5" />
                      <span>连续翻页</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('flatplan')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
                        viewMode === 'flatplan'
                          ? 'bg-white text-[#1A1917] shadow-xs'
                          : 'text-[#6E6B64] hover:text-[#1A1917]'
                      }`}
                    >
                      <Grid2x2 className="w-3.5 h-3.5" />
                      <span>全书落版台</span>
                    </button>
                  </div>

                  <span className="hidden xl:inline text-[11.5px] text-[#6E6B64] truncate">
                    {doc.sourceLabel} · 共 {sheets.length} 页
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center p-0.5 bg-[#E8E6E0] rounded-md">
                    {(
                      [
                        { id: '16:9', label: '16:9 屏阅版' },
                        { id: 'A4', label: 'A4 竖版画册' },
                      ] as Array<{ id: PageFormat; label: string }>
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => handleUpdateBinding({ pageFormat: fmt.id })}
                        className={`px-2.5 py-1 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
                          doc.bindingSettings.pageFormat === fmt.id
                            ? 'bg-white text-[#1A1917] shadow-xs'
                            : 'text-[#6E6B64] hover:text-[#1A1917]'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>

                  {viewMode === 'continuous' && (
                    <div className="hidden sm:flex items-center gap-1 text-[11.5px] text-[#6E6B64]">
                      <button
                        type="button"
                        onClick={() => {
                          setZoomMode('manual');
                          setManualZoom(Math.max(0.4, Number((effectiveScale - 0.1).toFixed(2))));
                        }}
                        title="缩小画幅"
                        className="p-1 rounded hover:bg-[#E5E3DD] text-[#1A1917]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center font-mono tabular-nums text-[#1A1917]">
                        {Math.round(effectiveScale * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setZoomMode('manual');
                          setManualZoom(Math.min(1.15, Number((effectiveScale + 0.1).toFixed(2))));
                        }}
                        title="放大画幅"
                        className="p-1 rounded hover:bg-[#E5E3DD] text-[#1A1917]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomMode('fit')}
                        title="自适应画幅宽度"
                        className={`p-1 rounded transition-colors ${
                          zoomMode === 'fit'
                            ? 'text-[#1A1917] bg-[#E5E3DD]'
                            : 'hover:bg-[#E5E3DD] text-[#6E6B64]'
                        }`}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div
                ref={canvasViewportRef}
                className="flex-1 overflow-auto studio-scroll px-8 py-8"
              >
                {viewMode === 'continuous' ? (
                  <div className="flex flex-col items-center gap-9 pb-16">
                    {sheets.map((sheet) => {
                      const isSheetSelected =
                        selected.type === sheet.nodeType &&
                        (sheet.nodeId ? selected.id === sheet.nodeId : !selected.id);
                      const scaledW = Math.round(dims.widthPx * effectiveScale);
                      const scaledH = Math.round(dims.heightPx * effectiveScale);

                      return (
                        <div
                          key={sheet.sheetId}
                          ref={(el) => {
                            sheetRefs.current[sheet.sheetId] = el;
                          }}
                          onClick={() =>
                            setSelected({ type: sheet.nodeType, id: sheet.nodeId })
                          }
                          className="flex flex-col items-start cursor-pointer group"
                        >
                          <div
                            className="mb-2 flex items-center justify-between text-[11px] px-0.5"
                            style={{ width: `${scaledW}px` }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono tabular-nums text-[#6E6B64]">
                                P.{String(sheet.pageNumber).padStart(2, '0')}
                              </span>
                              <span className="text-[#B5B2AA]">·</span>
                              <span
                                className={`truncate ${
                                  isSheetSelected
                                    ? 'text-[#1A1917] font-semibold'
                                    : 'text-[#6E6B64]'
                                }`}
                              >
                                {sheet.label}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums text-[#9A978F] shrink-0">
                              {dims.widthMm}×{dims.heightMm}mm
                            </span>
                          </div>

                          <div
                            className={`relative book-sheet-elevation transition-all ${
                              isSheetSelected
                                ? 'ring-2 ring-[#1A1917] ring-offset-4 ring-offset-[#F2F1EE]'
                                : 'group-hover:ring-1 group-hover:ring-[#1A1917]/30'
                            }`}
                            style={{
                              width: `${scaledW}px`,
                              height: `${scaledH}px`,
                            }}
                          >
                            <div
                              style={{
                                width: `${dims.widthPx}px`,
                                height: `${dims.heightPx}px`,
                                transform: `scale(${effectiveScale})`,
                                transformOrigin: 'top left',
                              }}
                            >
                              <BookSheetView
                                sheet={sheet}
                                doc={doc}
                                totalPages={sheets.length}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="max-w-[1240px] mx-auto pb-16">
                    <div className="mb-6 flex items-baseline justify-between border-b border-[#E2E0DA] pb-3">
                      <div>
                        <h3 className="text-[14px] font-semibold text-[#1A1917]">
                          全书缩略图落版台 · Flatplan Overview
                        </h3>
                        <p className="text-[11.5px] text-[#6E6B64] mt-0.5">
                          总览原站各区块在纸面的黑白灰节奏与图文疏密；点击任意页进入精修预览
                        </p>
                      </div>
                      <span className="text-[11.5px] font-mono tabular-nums text-[#6E6B64]">
                        {dims.label} · {sheets.length} Pages
                      </span>
                    </div>

                    <div
                      className={`grid gap-6 ${
                        doc.bindingSettings.pageFormat === 'A4'
                          ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
                          : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                      }`}
                    >
                      {sheets.map((sheet) => {
                        const thumbScale = doc.bindingSettings.pageFormat === 'A4' ? 0.27 : 0.26;
                        const thumbW = Math.round(dims.widthPx * thumbScale);
                        const thumbH = Math.round(dims.heightPx * thumbScale);
                        const isSheetSelected =
                          selected.type === sheet.nodeType &&
                          (sheet.nodeId ? selected.id === sheet.nodeId : !selected.id);

                        return (
                          <button
                            key={sheet.sheetId}
                            type="button"
                            onClick={() =>
                              handleSelectAndScroll(
                                { type: sheet.nodeType, id: sheet.nodeId },
                                true
                              )
                            }
                            className="flex flex-col items-start text-left group"
                          >
                            <div
                              className={`book-sheet-thumb-elevation overflow-hidden transition-transform duration-150 group-hover:-translate-y-0.5 ${
                                isSheetSelected
                                  ? 'ring-2 ring-[#1A1917] ring-offset-2 ring-offset-[#F2F1EE]'
                                  : ''
                              }`}
                              style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
                            >
                              <div
                                style={{
                                  width: `${dims.widthPx}px`,
                                  height: `${dims.heightPx}px`,
                                  transform: `scale(${thumbScale})`,
                                  transformOrigin: 'top left',
                                  pointerEvents: 'none',
                                }}
                              >
                                <BookSheetView
                                  sheet={sheet}
                                  doc={doc}
                                  totalPages={sheets.length}
                                />
                              </div>
                            </div>
                            <div
                              className="mt-2 flex items-center justify-between gap-2 text-[11px]"
                              style={{ width: `${thumbW}px` }}
                            >
                              <span className="truncate font-medium text-[#1A1917]">
                                {sheet.label}
                              </span>
                              <span className="font-mono tabular-nums text-[#6E6B64] shrink-0">
                                {String(sheet.pageNumber).padStart(2, '0')}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </main>

            {/* Right Column: Inspector (280px) */}
            <InspectorPanel
              doc={doc}
              selected={selected}
              preflightIssues={preflightIssues}
              onSelectNode={(node) => handleSelectAndScroll(node, true)}
              onUpdateBinding={handleUpdateBinding}
              onUpdateCover={(patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  snapshot: { ...prev.snapshot, ...patch },
                }))
              }
              onUpdateAbout={(patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  snapshot: {
                    ...prev.snapshot,
                    about: { ...prev.snapshot.about, ...patch },
                  },
                }))
              }
              onUpdateChapter={(chapterId, patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  snapshot: {
                    ...prev.snapshot,
                    chapters: prev.snapshot.chapters.map((c) =>
                      c.id === chapterId ? { ...c, ...patch } : c
                    ),
                  },
                }))
              }
              onUpdateProject={(projectId, patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  snapshot: {
                    ...prev.snapshot,
                    projects: prev.snapshot.projects.map((p) =>
                      p.id === projectId ? { ...p, ...patch } : p
                    ),
                  },
                }))
              }
              onUpdatePrintOnly={(pageId, patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  printOnlyPages: prev.printOnlyPages.map((p) =>
                    p.id === pageId ? { ...p, ...patch } : p
                  ),
                }))
              }
              onUpdateColophon={(patch) =>
                updateDoc((prev) => ({
                  ...prev,
                  snapshot: {
                    ...prev.snapshot,
                    colophon: { ...prev.snapshot.colophon, ...patch },
                  },
                }))
              }
            />
          </div>
        )}
      </div>

      {/* Direct URL / SPA Fallback / Versions Modal */}
      {importModalState.open && (
        <ImportModal
          initialTab={importModalState.tab}
          currentDoc={doc}
          discoveredLinks={discoveredLinks}
          savedVersions={savedVersions}
          onClose={() => setImportModalState((s) => ({ ...s, open: false }))}
          onReplaceWithSnapshot={handleReplaceWithSnapshot}
          onAppendSnapshot={handleAppendSnapshot}
          onSaveVersion={handleSaveVersion}
          onLoadVersion={handleLoadVersion}
          onDeleteVersion={handleDeleteVersion}
        />
      )}

      {/* Minimal Pre-Print Vector PDF Guide Modal */}
      {showPrintGuide && doc && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowPrintGuide(false)}
        >
          <div
            className="w-full max-w-[440px] bg-[#FAF9F7] border border-[#DCDAD3] rounded-lg shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#1A1917]">
                  导出真矢量 PDF 前确认
                </h3>
                <p className="text-[12px] text-[#6E6B64] mt-1 font-mono tabular-nums">
                  {dims.label} · 共 {sheets.length} 页 · 文字可复制 / 链接可点击
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintGuide(false)}
                className="p-1 rounded text-[#6E6B64] hover:text-[#1A1917]"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 bg-white border border-[#E2E0DA] rounded text-[12.5px] text-[#1A1917] leading-relaxed">
              请在随后弹出的浏览器打印窗口中，展开「更多设置」并勾选{' '}
              <strong className="font-semibold">背景图形（Background graphics）</strong>，同时将边距设为{' '}
              <strong className="font-semibold">无（Margins: None）</strong>，即可 100% 完整保留原网站所有底色、字体与满出血画幅。
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPrintGuide(false)}
                className="px-3.5 py-2 text-[12px] font-medium text-[#6E6B64] hover:text-[#1A1917] rounded"
              >
                返回检查
              </button>
              <button
                type="button"
                onClick={handleExecutePrint}
                className="inline-flex items-center gap-2 px-4 py-2 text-[12.5px] font-medium text-white bg-[#1A1917] hover:bg-[#302E2B] rounded-md transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>打开打印引擎导出 PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Native Print-Only Pure Vector Sheet Container */}
      {doc && (
        <div className="print-export-root" aria-hidden="true">
          {sheets.map((sheet) => (
            <div
              key={`print-${sheet.sheetId}`}
              className="print-sheet-wrapper"
              style={{
                width: `${dims.widthMm}mm`,
                height: `${dims.heightMm}mm`,
              }}
            >
              <BookSheetView
                sheet={sheet}
                doc={doc}
                totalPages={sheets.length}
                isPrintMode
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
