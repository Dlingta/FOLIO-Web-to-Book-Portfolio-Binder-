import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid2x2,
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
} from './types';
import { PRESET_DARK_GALLERY, PRESET_LIGHT_LAB, createPrintOnlyTemplate } from './presets';
import { BookSheetView, buildBookSheets, runPreflightAudit } from './components/BookRenderer';
import { OutlineSidebar } from './components/OutlineSidebar';
import { InspectorPanel } from './components/InspectorPanel';
import { ImportModal } from './components/ImportModal';

const STORAGE_ACTIVE_KEY = 'folio_active_book_v1';
const STORAGE_VERSIONS_KEY = 'folio_saved_versions_v1';

function loadInitialBook(): BookDocument {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BookDocument;
      if (parsed && parsed.snapshot && Array.isArray(parsed.snapshot.chapters)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to built-in preset
  }
  return structuredClone(PRESET_DARK_GALLERY);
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
  const [doc, setDoc] = useState<BookDocument>(() => loadInitialBook());
  const [savedVersions, setSavedVersions] = useState<SavedVersion[]>(() => loadSavedVersions());
  const [selected, setSelected] = useState<SelectedNode>({ type: 'cover' });
  const [viewMode, setViewMode] = useState<'continuous' | 'flatplan'>('continuous');
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualZoom, setManualZoom] = useState<number>(0.78);
  const [canvasWidth, setCanvasWidth] = useState<number>(860);

  const [importModalState, setImportModalState] = useState<{
    open: boolean;
    tab: 'capture' | 'url' | 'versions';
  }>({ open: false, tab: 'capture' });
  const [showPrintGuide, setShowPrintGuide] = useState(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Build paginated sheets & live preflight audit
  const sheets = useMemo(() => buildBookSheets(doc), [doc]);
  const preflightIssues = useMemo(() => runPreflightAudit(doc), [doc]);
  const dims = SHEET_FORMATS[doc.bindingSettings.pageFormat];

  // Persist active book & saved versions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(doc));
    } catch {
      // Ignore quota exceeded on huge inline data URLs
    }
  }, [doc]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VERSIONS_KEY, JSON.stringify(savedVersions));
    } catch {
      // ignore
    }
  }, [savedVersions]);

  // Dynamically inject @page CSS rule for exact vector PDF page dimensions
  useEffect(() => {
    const styleId = 'folio-dynamic-print-page';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const { widthMm, heightMm } = SHEET_FORMATS[doc.bindingSettings.pageFormat];
    styleEl.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`;
  }, [doc.bindingSettings.pageFormat]);

  // Track center canvas viewport width for seamless responsive paper fit
  useEffect(() => {
    const el = canvasViewportRef.current;
    if (!el) return;
    const updateWidth = () => setCanvasWidth(el.clientWidth);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const effectiveScale = useMemo(() => {
    if (zoomMode === 'manual') return manualZoom;
    const availableW = Math.max(320, canvasWidth - 88);
    const maxAllowed = doc.bindingSettings.pageFormat === 'A4' ? 0.78 : 0.92;
    return Math.min(maxAllowed, Math.max(0.36, availableW / dims.widthPx));
  }, [zoomMode, manualZoom, canvasWidth, dims.widthPx, doc.bindingSettings.pageFormat]);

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

  // Document mutation handlers
  const handleLoadPreset = (preset: BookDocument) => {
    setDoc(structuredClone(preset));
    setSelected({ type: 'cover' });
    setViewMode('continuous');
  };

  const handleReplaceWithSnapshot = (snapshot: SiteSnapshot, sourceLabel: string) => {
    setDoc({
      id: createId('book'),
      versionName: `${snapshot.siteTitle} · 装帧草稿`,
      sourceLabel,
      snapshot,
      coverVisible: true,
      aboutVisible: true,
      tocVisible: true,
      colophonVisible: true,
      printOnlyPages: [],
      bindingSettings: {
        pageFormat: doc.bindingSettings.pageFormat,
        followOriginalDNA: true,
        inheritRadius: true,
        radiusOverride: snapshot.designDNA.borderRadius,
        paperOverride: 'original',
        showRunningHeader: true,
        showPageNumbers: true,
        forceProjectPageBreak: true,
      },
    });
    setSelected({ type: 'cover' });
  };

  const handleAppendSnapshot = (incoming: SiteSnapshot) => {
    setDoc((prev) => appendSnapshotToBook(prev, incoming));
  };

  const handleUpdateBinding = (patch: Partial<GlobalBindingSettings>) => {
    setDoc((prev) => ({
      ...prev,
      bindingSettings: { ...prev.bindingSettings, ...patch },
    }));
  };

  const handleToggleCorePage = (
    page: 'coverVisible' | 'aboutVisible' | 'tocVisible' | 'colophonVisible'
  ) => {
    setDoc((prev) => ({ ...prev, [page]: !prev[page] }));
  };

  const handleToggleChapterVisible = (chapterId: string) => {
    setDoc((prev) => ({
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
    setDoc((prev) => ({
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
    setDoc((prev) => ({
      ...prev,
      printOnlyPages: prev.printOnlyPages.map((p) =>
        p.id === pageId ? { ...p, visible: !p.visible } : p
      ),
    }));
  };

  const handleMoveChapter = (chapterId: string, dir: -1 | 1) => {
    setDoc((prev) => {
      const list = [...prev.snapshot.chapters];
      const idx = list.findIndex((c) => c.id === chapterId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, snapshot: { ...prev.snapshot, chapters: list } };
    });
  };

  const handleReorderChapters = (sourceId: string, targetId: string) => {
    setDoc((prev) => {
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
    setDoc((prev) => {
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
    setDoc((prev) => {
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
    const newCh: Chapter = {
      id: createId('ch'),
      titleZh: `新章节 ${doc.snapshot.chapters.length + 1}`,
      titleEn: `Chapter ${String(doc.snapshot.chapters.length + 1).padStart(2, '0')}`,
      statement: '在此撰写本章节的策展脉络与研究线索。',
      visible: true,
    };
    setDoc((prev) => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        chapters: [...prev.snapshot.chapters, newCh],
      },
    }));
    setSelected({ type: 'chapter', id: newCh.id });
  };

  const handleDeleteChapter = (chapterId: string) => {
    setDoc((prev) => {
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
    setDoc((prev) => ({
      ...prev,
      printOnlyPages: [...prev.printOnlyPages, page],
    }));
    setSelected({ type: 'print-only', id: page.id });
  };

  const handleDeletePrintOnlyPage = (pageId: string) => {
    setDoc((prev) => ({
      ...prev,
      printOnlyPages: prev.printOnlyPages.filter((p) => p.id !== pageId),
    }));
    if (selected.type === 'print-only' && selected.id === pageId) {
      setSelected({ type: 'cover' });
    }
  };

  const handleSaveVersion = (name: string) => {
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

  const isPresetDark = doc.id === PRESET_DARK_GALLERY.id;
  const isPresetLight = doc.id === PRESET_LIGHT_LAB.id;

  return (
    <>
      {/* Main Three-Column Studio Workbench (Hidden in @media print) */}
      <div className="no-print h-screen w-screen flex flex-col overflow-hidden bg-[#F2F1EE] text-[#1A1917]">
        {/* Top Bar: Strict 3-Zone Editorial Contract */}
        <header className="h-[54px] shrink-0 px-6 bg-[#FAF9F7] border-b border-[#E2E0DA] flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <span
            className="text-[19px] font-semibold tracking-[0.06em] text-[#1A1917] whitespace-nowrap shrink-0"
            style={{ fontFamily: '"Cormorant Garamond", "Noto Serif SC", serif' }}
          >
            FOLIO
          </span>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-7 text-[13px] font-medium text-[#6E6B64]">
            <button
              type="button"
              onClick={() => handleLoadPreset(PRESET_DARK_GALLERY)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b ${
                isPresetDark
                  ? 'text-[#1A1917] border-[#1A1917]'
                  : 'border-transparent hover:text-[#1A1917]'
              }`}
            >
              深色画廊预设
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset(PRESET_LIGHT_LAB)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b ${
                isPresetLight
                  ? 'text-[#1A1917] border-[#1A1917]'
                  : 'border-transparent hover:text-[#1A1917]'
              }`}
            >
              浅色实验预设
            </button>
            <button
              type="button"
              onClick={() => setImportModalState({ open: true, tab: 'capture' })}
              className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
            >
              捕获与导入网站
            </button>
            <button
              type="button"
              onClick={() => setImportModalState({ open: true, tab: 'versions' })}
              className="py-1 border-b border-transparent hover:text-[#1A1917] transition-colors whitespace-nowrap shrink-0"
            >
              投递版本 ({savedVersions.length})
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowPrintGuide(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-[12.5px] font-medium text-[#FAF9F7] bg-[#1A1917] hover:bg-[#302E2B] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>导出矢量 PDF</span>
            </button>
          </div>
        </header>

        {/* Three-Column Workbench Body */}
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
            {/* Canvas Sub-Toolbar */}
            <div className="h-[46px] shrink-0 px-5 bg-[#F6F5F2] border-b border-[#E2E0DA] flex items-center justify-between gap-4">
              {/* View mode segmented switch */}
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

              {/* Format & Zoom controls */}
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

            {/* Scrollable Print Desk */}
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
                        {/* Quiet editorial sheet caption above paper */}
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

                        {/* Scaled True-Proportion Paper Sheet */}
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
                /* Flatplan Grid Overview (全书缩略图落版台) */
                <div className="max-w-[1240px] mx-auto pb-16">
                  <div className="mb-6 flex items-baseline justify-between border-b border-[#E2E0DA] pb-3">
                    <div>
                      <h3 className="text-[14px] font-semibold text-[#1A1917]">
                        全书缩略图落版台 · Flatplan Overview
                      </h3>
                      <p className="text-[11.5px] text-[#6E6B64] mt-0.5">
                        总览全书黑白灰节奏、图文疏密与章节呼吸；点击任意缩略图进入精修预览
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
              setDoc((prev) => ({
                ...prev,
                snapshot: { ...prev.snapshot, ...patch },
              }))
            }
            onUpdateAbout={(patch) =>
              setDoc((prev) => ({
                ...prev,
                snapshot: {
                  ...prev.snapshot,
                  about: { ...prev.snapshot.about, ...patch },
                },
              }))
            }
            onUpdateChapter={(chapterId, patch) =>
              setDoc((prev) => ({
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
              setDoc((prev) => ({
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
              setDoc((prev) => ({
                ...prev,
                printOnlyPages: prev.printOnlyPages.map((p) =>
                  p.id === pageId ? { ...p, ...patch } : p
                ),
              }))
            }
            onUpdateColophon={(patch) =>
              setDoc((prev) => ({
                ...prev,
                snapshot: {
                  ...prev.snapshot,
                  colophon: { ...prev.snapshot.colophon, ...patch },
                },
              }))
            }
          />
        </div>
      </div>

      {/* Import / Capture / Versions Modal */}
      {importModalState.open && (
        <ImportModal
          initialTab={importModalState.tab}
          currentDoc={doc}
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
      {showPrintGuide && (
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
              <strong className="font-semibold">无（Margins: None）</strong>，即可 100% 完整保留原站深浅底色与满出血画幅。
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
    </>
  );
}
