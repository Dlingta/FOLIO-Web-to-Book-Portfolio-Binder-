import React, { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import {
  BookDocument,
  Chapter,
  DesignDNA,
  GlobalBindingSettings,
  MediaItem,
  OutlineNodeType,
  PreflightIssue,
  PrintOnlyPage,
  ProjectItem,
  SHEET_FORMATS,
  sanitizeHref,
  sanitizeMediaSrc,
} from '../types';
import { QrCodeSvg } from './QrCodeSvg';

export interface TocEntry {
  kind: 'about' | 'chapter' | 'project' | 'print-only' | 'colophon';
  label: string;
  sublabel?: string;
  indexNumber?: string;
  pageNumber: number;
  nodeType: OutlineNodeType;
  nodeId?: string;
}

export interface RenderedSheet {
  sheetId: string;
  pageNumber: number;
  kind:
    | 'cover'
    | 'about'
    | 'toc'
    | 'print-only'
    | 'chapter'
    | 'project'
    | 'project-pair'
    | 'project-plate'
    | 'colophon';
  nodeType: OutlineNodeType;
  nodeId?: string;
  label: string;
  runningTitle: string;
  chapterIndex?: string;
  chapter?: Chapter;
  project?: ProjectItem;
  pairedProjects?: [ProjectItem, ProjectItem];
  plateMedia?: MediaItem[];
  plateIndex?: number;
  printOnlyPage?: PrintOnlyPage;
  tocEntries?: TocEntry[];
  chapterProjects?: Array<{ project: ProjectItem; pageNumber: number }>;
}

export function resolveEffectiveDNA(dna: DesignDNA, settings: GlobalBindingSettings): DesignDNA {
  if (settings.followOriginalDNA) {
    return dna;
  }

  const radius = settings.inheritRadius ? dna.borderRadius : settings.radiusOverride;

  if (settings.paperOverride === 'warm-paper') {
    return {
      ...dna,
      bgColor: '#F8F6F1',
      surfaceColor: '#FFFFFF',
      textColor: '#1B1A17',
      mutedColor: '#69665E',
      borderColor: 'rgba(27, 26, 23, 0.11)',
      borderRadius: radius,
      themeMode: 'light',
    };
  }

  if (settings.paperOverride === 'pure-white') {
    return {
      ...dna,
      bgColor: '#FFFFFF',
      surfaceColor: '#F6F6F5',
      textColor: '#141414',
      mutedColor: '#666664',
      borderColor: 'rgba(20, 20, 20, 0.11)',
      borderRadius: radius,
      themeMode: 'light',
    };
  }

  if (settings.paperOverride === 'obsidian') {
    return {
      ...dna,
      bgColor: '#0D0D0F',
      surfaceColor: '#161619',
      textColor: '#F0EFEA',
      mutedColor: '#98968E',
      borderColor: 'rgba(240, 239, 234, 0.14)',
      borderRadius: radius,
      themeMode: 'dark',
    };
  }

  return {
    ...dna,
    borderRadius: radius,
  };
}

function getOrderedVisibleMedia(project: ProjectItem): MediaItem[] {
  const visible = project.media.filter((m) => !m.hidden);
  const heroIdx = visible.findIndex((m) => m.isHero);
  if (heroIdx > 0) {
    const hero = visible[heroIdx];
    return [hero, ...visible.slice(0, heroIdx), ...visible.slice(heroIdx + 1)];
  }
  return visible;
}

export function buildBookSheets(doc: BookDocument): RenderedSheet[] {
  const { snapshot, bindingSettings } = doc;
  const isA4 = bindingSettings.pageFormat === 'A4';
  const sheets: RenderedSheet[] = [];

  const pushSheet = (sheet: Omit<RenderedSheet, 'pageNumber'>) => {
    sheets.push({
      ...sheet,
      pageNumber: sheets.length + 1,
    });
  };

  if (doc.coverVisible) {
    pushSheet({
      sheetId: 'sheet-cover',
      kind: 'cover',
      nodeType: 'cover',
      label: '封面 Cover',
      runningTitle: snapshot.siteTitle,
    });
  }

  let aboutPageNum: number | undefined;
  if (doc.aboutVisible) {
    aboutPageNum = sheets.length + 1;
    pushSheet({
      sheetId: 'sheet-about',
      kind: 'about',
      nodeType: 'about',
      label: '关于与理念 About',
      runningTitle: snapshot.about.heading || '关于与理念',
    });
  }

  const printAfterAbout = doc.printOnlyPages.filter((p) => p.visible && p.insertAfter === 'about');
  const printPageMap = new Map<string, number>();
  for (const pp of printAfterAbout) {
    printPageMap.set(pp.id, sheets.length + 1);
    pushSheet({
      sheetId: `sheet-print-${pp.id}`,
      kind: 'print-only',
      nodeType: 'print-only',
      nodeId: pp.id,
      label: pp.title,
      runningTitle: pp.title,
      printOnlyPage: pp,
    });
  }

  let tocSheetIdx = -1;
  if (doc.tocVisible) {
    tocSheetIdx = sheets.length;
    pushSheet({
      sheetId: 'sheet-toc',
      kind: 'toc',
      nodeType: 'toc',
      label: '总目录 Index',
      runningTitle: '总目录 · Index',
      tocEntries: [],
    });
  }

  const printAfterToc = doc.printOnlyPages.filter((p) => p.visible && p.insertAfter === 'toc');
  for (const pp of printAfterToc) {
    printPageMap.set(pp.id, sheets.length + 1);
    pushSheet({
      sheetId: `sheet-print-${pp.id}`,
      kind: 'print-only',
      nodeType: 'print-only',
      nodeId: pp.id,
      label: pp.title,
      runningTitle: pp.title,
      printOnlyPage: pp,
    });
  }

  const visibleChapters = snapshot.chapters.filter((c) => c.visible);
  const tocEntries: TocEntry[] = [];

  if (aboutPageNum !== undefined) {
    tocEntries.push({
      kind: 'about',
      label: snapshot.about.heading || '关于与理念',
      sublabel: snapshot.about.subheading || 'About & Manifesto',
      pageNumber: aboutPageNum,
      nodeType: 'about',
    });
  }

  for (const pp of printAfterAbout) {
    tocEntries.push({
      kind: 'print-only',
      label: pp.title,
      sublabel: pp.subtitle || '纸面专属页',
      pageNumber: printPageMap.get(pp.id) || 1,
      nodeType: 'print-only',
      nodeId: pp.id,
    });
  }

  for (const pp of printAfterToc) {
    tocEntries.push({
      kind: 'print-only',
      label: pp.title,
      sublabel: pp.subtitle || '纸面专属页',
      pageNumber: printPageMap.get(pp.id) || 1,
      nodeType: 'print-only',
      nodeId: pp.id,
    });
  }

  visibleChapters.forEach((chapter, chIdx) => {
    const chapterIndex = String(chIdx + 1).padStart(2, '0');
    const chapterProjects = snapshot.projects.filter(
      (p) => p.visible && p.chapterId === chapter.id
    );

    const chapterSheetIndex = sheets.length;
    const chapterPageNum = sheets.length + 1;
    pushSheet({
      sheetId: `sheet-chapter-${chapter.id}`,
      kind: 'chapter',
      nodeType: 'chapter',
      nodeId: chapter.id,
      label: `章节 ${chapterIndex} · ${chapter.titleZh}`,
      runningTitle: `${chapterIndex} ${chapter.titleZh}`,
      chapterIndex,
      chapter,
      chapterProjects: [],
    });

    tocEntries.push({
      kind: 'chapter',
      indexNumber: chapterIndex,
      label: chapter.titleZh,
      sublabel: chapter.titleEn,
      pageNumber: chapterPageNum,
      nodeType: 'chapter',
      nodeId: chapter.id,
    });

    const chProjectRefs: Array<{ project: ProjectItem; pageNumber: number }> = [];

    let i = 0;
    while (i < chapterProjects.length) {
      const proj = chapterProjects[i];
      const nextProj = chapterProjects[i + 1];
      const projMedia = getOrderedVisibleMedia(proj);

      // When user turns off "forceProjectPageBreak", pair two consecutive compact projects on one spread
      const canPair =
        !bindingSettings.forceProjectPageBreak &&
        nextProj &&
        projMedia.length <= 1 &&
        getOrderedVisibleMedia(nextProj).length <= 1 &&
        proj.layoutMode !== 'hero-bleed' &&
        nextProj.layoutMode !== 'hero-bleed';

      if (canPair && nextProj) {
        const pairPageNum = sheets.length + 1;
        pushSheet({
          sheetId: `sheet-pair-${proj.id}-${nextProj.id}`,
          kind: 'project-pair',
          nodeType: 'project',
          nodeId: proj.id,
          label: `${proj.title} / ${nextProj.title}`,
          runningTitle: `${chapterIndex} ${chapter.titleZh}`,
          chapterIndex,
          chapter,
          project: proj,
          pairedProjects: [proj, nextProj],
        });
        chProjectRefs.push({ project: proj, pageNumber: pairPageNum });
        chProjectRefs.push({ project: nextProj, pageNumber: pairPageNum });
        tocEntries.push({
          kind: 'project',
          label: proj.title,
          sublabel: [proj.subtitle, proj.year].filter(Boolean).join(' · '),
          pageNumber: pairPageNum,
          nodeType: 'project',
          nodeId: proj.id,
        });
        tocEntries.push({
          kind: 'project',
          label: nextProj.title,
          sublabel: [nextProj.subtitle, nextProj.year].filter(Boolean).join(' · '),
          pageNumber: pairPageNum,
          nodeType: 'project',
          nodeId: nextProj.id,
        });
        i += 2;
        continue;
      }

      const projPageNum = sheets.length + 1;
      const firstSheetCapacity =
        proj.layoutMode === 'hero-bleed'
          ? 1
          : proj.layoutMode === 'equal-height-grid'
            ? isA4
              ? 2
              : 3
            : isA4
              ? 2
              : 2;

      const primaryMedia = projMedia.slice(0, firstSheetCapacity);
      const overflowMedia = projMedia.slice(firstSheetCapacity);

      pushSheet({
        sheetId: `sheet-project-${proj.id}`,
        kind: 'project',
        nodeType: 'project',
        nodeId: proj.id,
        label: proj.title,
        runningTitle: `${chapterIndex} ${chapter.titleZh} / ${proj.title}`,
        chapterIndex,
        chapter,
        project: proj,
        plateMedia: primaryMedia,
      });

      chProjectRefs.push({ project: proj, pageNumber: projPageNum });
      tocEntries.push({
        kind: 'project',
        label: proj.title,
        sublabel: [proj.subtitle, proj.year].filter(Boolean).join(' · '),
        pageNumber: projPageNum,
        nodeType: 'project',
        nodeId: proj.id,
      });

      // Paginate overflow media onto dedicated continuation plate sheets (zero clipping / zero mid-image split)
      const perPlateSheet = isA4 ? 2 : 2;
      for (let mIdx = 0; mIdx < overflowMedia.length; mIdx += perPlateSheet) {
        const chunk = overflowMedia.slice(mIdx, mIdx + perPlateSheet);
        const plateNum = Math.floor(mIdx / perPlateSheet) + 2;
        pushSheet({
          sheetId: `sheet-plate-${proj.id}-${plateNum}`,
          kind: 'project-plate',
          nodeType: 'project',
          nodeId: proj.id,
          label: `${proj.title} · 图版 ${plateNum}`,
          runningTitle: `${proj.title} · Plates`,
          chapterIndex,
          chapter,
          project: proj,
          plateMedia: chunk,
          plateIndex: plateNum,
        });
      }

      i += 1;
    }

    sheets[chapterSheetIndex].chapterProjects = chProjectRefs;
  });

  const printAtEnd = doc.printOnlyPages.filter((p) => p.visible && p.insertAfter === 'end');
  for (const pp of printAtEnd) {
    const pNum = sheets.length + 1;
    pushSheet({
      sheetId: `sheet-print-${pp.id}`,
      kind: 'print-only',
      nodeType: 'print-only',
      nodeId: pp.id,
      label: pp.title,
      runningTitle: pp.title,
      printOnlyPage: pp,
    });
    tocEntries.push({
      kind: 'print-only',
      label: pp.title,
      sublabel: pp.subtitle || '纸面专属页',
      pageNumber: pNum,
      nodeType: 'print-only',
      nodeId: pp.id,
    });
  }

  if (doc.colophonVisible) {
    const coloPageNum = sheets.length + 1;
    pushSheet({
      sheetId: 'sheet-colophon',
      kind: 'colophon',
      nodeType: 'colophon',
      label: '封底联络 Colophon',
      runningTitle: 'Colophon',
    });
    tocEntries.push({
      kind: 'colophon',
      label: '封底与联络',
      sublabel: 'Colophon & Online Index',
      pageNumber: coloPageNum,
      nodeType: 'colophon',
    });
  }

  if (tocSheetIdx >= 0) {
    sheets[tocSheetIdx].tocEntries = tocEntries;
  }

  return sheets;
}

export function runPreflightAudit(doc: BookDocument): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  const { snapshot } = doc;

  if (doc.colophonVisible && !snapshot.colophon.website.trim()) {
    issues.push({
      id: 'pf-colophon-url',
      severity: 'warning',
      nodeType: 'colophon',
      nodeTitle: '封底联络',
      message: '封底缺少原站网址',
      detail: '填写原站 URL 后将自动生成可扫码直达的矢量二维码。',
    });
  }

  const aboutChars = snapshot.about.paragraphs.join('').length;
  if (doc.aboutVisible && aboutChars > 460) {
    issues.push({
      id: 'pf-about-dense',
      severity: 'info',
      nodeType: 'about',
      nodeTitle: '关于与理念',
      message: `关于页正文偏长（${aboutChars} 字）`,
      detail: '建议精简至 350 字以内，保证纸面阅读的留白呼吸感。',
    });
  }

  const visibleChapterIds = new Set(
    snapshot.chapters.filter((c) => c.visible).map((c) => c.id)
  );

  for (const proj of snapshot.projects) {
    if (!proj.visible || !visibleChapterIds.has(proj.chapterId)) continue;
    const activeMedia = proj.media.filter((m) => !m.hidden);

    if (activeMedia.length === 0) {
      issues.push({
        id: `pf-nomedia-${proj.id}`,
        severity: 'warning',
        nodeType: 'project',
        nodeId: proj.id,
        nodeTitle: proj.title,
        message: '项目缺少可见视觉图版',
        detail: '当前所有图片已隐藏或未捕获到图片，建议在右侧勾选恢复或补充图源。',
      });
    }

    for (const m of activeMedia) {
      if (m.type === 'image') {
        if (!sanitizeMediaSrc(m.src)) {
          issues.push({
            id: `pf-badsrc-${m.id}`,
            severity: 'warning',
            nodeType: 'project',
            nodeId: proj.id,
            nodeTitle: proj.title,
            message: `图片地址无效：${m.alt}`,
            detail: '建议在右侧图片筛选器中隐藏该项，或替换为有效高清图片链接。',
          });
        } else if (m.naturalWidth && m.naturalWidth < 720) {
          issues.push({
            id: `pf-lowres-${m.id}`,
            severity: 'info',
            nodeType: 'project',
            nodeId: proj.id,
            nodeTitle: proj.title,
            message: `低分辨率提示（宽 ${m.naturalWidth}px）`,
            detail: `图版「${m.alt}」像素偏低，大幅打印时可能略显柔和。`,
          });
        }
      } else if (m.type === 'video' && !sanitizeMediaSrc(m.posterSrc)) {
        issues.push({
          id: `pf-vidposter-${m.id}`,
          severity: 'info',
          nodeType: 'project',
          nodeId: proj.id,
          nodeTitle: proj.title,
          message: '动态视频缺少定格封面帧',
          detail: '跨域视频无法在前端自动截帧，建议保留原站链接或补充一张静态图替代。',
        });
      }
    }

    const totalText = proj.summary.length + proj.paragraphs.join('').length;
    if (totalText > 380) {
      issues.push({
        id: `pf-dense-${proj.id}`,
        severity: 'info',
        nodeType: 'project',
        nodeId: proj.id,
        nodeTitle: proj.title,
        message: `单页文字密度较高（${totalText} 字）`,
        detail: '纸质阅读单页建议控制在 260–340 字以内，可精简概述以突出图版。',
      });
    }
  }

  return issues;
}

interface MediaFrameProps {
  media: MediaItem;
  dna: DesignDNA;
  inheritRadius: boolean;
  className?: string;
  objectFit?: 'cover' | 'contain';
  compactCaption?: boolean;
  fullBleed?: boolean;
}

function MediaFrame({
  media,
  dna,
  inheritRadius,
  className = '',
  objectFit = 'cover',
  compactCaption = false,
  fullBleed = false,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc =
    media.type === 'video'
      ? sanitizeMediaSrc(media.posterSrc)
      : sanitizeMediaSrc(media.src);

  const radiusPx = fullBleed
    ? 0
    : inheritRadius
      ? media.borderRadius ?? dna.borderRadius
      : dna.borderRadius;

  const safeLink = sanitizeHref(media.sourceUrl || (media.type === 'video' ? media.src : undefined));

  return (
    <figure
      className={`print-avoid-break flex flex-col ${className}`}
      style={{ margin: 0, minHeight: 0 }}
    >
      <div
        className="relative w-full flex-1 overflow-hidden"
        style={{
          borderRadius: `${radiusPx}px`,
          backgroundColor: dna.surfaceColor,
          border: fullBleed ? 'none' : `1px solid ${dna.borderColor}`,
          minHeight: 0,
        }}
      >
        {resolvedSrc && !failed ? (
          <img
            src={resolvedSrc}
            alt={media.alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`w-full h-full block ${
              objectFit === 'contain' ? 'object-contain' : 'object-cover'
            }`}
          />
        ) : (
          <div
            className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
            style={{
              background:
                dna.themeMode === 'dark'
                  ? `linear-gradient(135deg, ${dna.surfaceColor}, ${dna.bgColor})`
                  : `linear-gradient(135deg, ${dna.surfaceColor}, ${dna.bgColor})`,
              color: dna.mutedColor,
            }}
          >
            <span className="text-[11px] tracking-widest uppercase opacity-60">
              {media.type === 'video' ? 'Motion Archive Frame' : 'Visual Plate'}
            </span>
            <span
              className="mt-2 text-sm font-medium max-w-[260px]"
              style={{ color: dna.textColor }}
            >
              {media.alt}
            </span>
          </div>
        )}

        {/* Restrained architectural video freeze-frame strip */}
        {media.type === 'video' && (
          <div
            className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-3.5 py-2.5"
            style={{
              background:
                'linear-gradient(to top, rgba(10,10,12,0.82) 0%, rgba(10,10,12,0.52) 65%, transparent 100%)',
              color: '#F5F4F0',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="inline-flex items-center justify-center w-5 h-5 shrink-0"
                style={{
                  borderRadius: `${Math.min(radiusPx, 4)}px`,
                  backgroundColor: dna.accentColor,
                  color: '#FFFFFF',
                }}
              >
                <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
              </span>
              <span className="text-[11px] font-mono tabular-nums tracking-wide opacity-90 truncate">
                {media.timestamp || 'STILL FRAME'}
              </span>
            </div>
            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 underline underline-offset-2 opacity-95 hover:opacity-100"
                style={{ color: '#F5F4F0' }}
                onClick={(e) => e.stopPropagation()}
              >
                <span>原站动态预览</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {media.caption && !fullBleed && (
        <figcaption
          className={`mt-2 leading-snug ${compactCaption ? 'text-[10px]' : 'text-[11px]'}`}
          style={{ color: dna.mutedColor, fontFamily: dna.bodyFontFamily }}
        >
          {media.caption}
        </figcaption>
      )}
    </figure>
  );
}

interface BookSheetViewProps {
  sheet: RenderedSheet;
  doc: BookDocument;
  totalPages: number;
  isPrintMode?: boolean;
}

export const BookSheetView: React.FC<BookSheetViewProps> = ({
  sheet,
  doc,
  totalPages,
  isPrintMode = false,
}) => {
  const { snapshot, bindingSettings } = doc;
  const dna = resolveEffectiveDNA(snapshot.designDNA, bindingSettings);
  const dims = SHEET_FORMATS[bindingSettings.pageFormat];
  const isA4 = bindingSettings.pageFormat === 'A4';
  const showChrome = sheet.kind !== 'cover';
  const pageLabel = `${String(sheet.pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;

  const sheetStyle: React.CSSProperties = {
    width: isPrintMode ? `${dims.widthMm}mm` : `${dims.widthPx}px`,
    height: isPrintMode ? `${dims.heightMm}mm` : `${dims.heightPx}px`,
    backgroundColor: dna.bgColor,
    color: dna.textColor,
    fontFamily: dna.bodyFontFamily,
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const padX = isA4 ? '48px' : '56px';
  const padY = isA4 ? '46px' : '42px';

  const renderRunningChrome = () => {
    if (!showChrome) return null;
    if (!bindingSettings.showRunningHeader && !bindingSettings.showPageNumbers) return null;
    return (
      <>
        {bindingSettings.showRunningHeader && (
          <header
            className="flex items-center justify-between shrink-0 text-[10.5px] tracking-wide"
            style={{
              padding: `${isA4 ? 22 : 18}px ${padX} 12px`,
              color: dna.mutedColor,
              borderBottom: `1px solid ${dna.borderColor}`,
            }}
          >
            <span className="truncate max-w-[46%] font-medium" style={{ color: dna.textColor, opacity: 0.78 }}>
              {snapshot.siteTitle}
            </span>
            <span className="truncate max-w-[48%] text-right">{sheet.runningTitle}</span>
          </header>
        )}
        {bindingSettings.showPageNumbers && (
          <footer
            className="absolute bottom-0 inset-x-0 flex items-center justify-between pointer-events-none text-[10.5px] font-mono tabular-nums"
            style={{
              padding: `10px ${padX} ${isA4 ? 20 : 16}px`,
              color: dna.mutedColor,
            }}
          >
            <span className="truncate max-w-[65%] opacity-75">
              {snapshot.authorName}
              {snapshot.colophon.website ? ` · ${snapshot.colophon.website.replace(/^https?:\/\//, '')}` : ''}
            </span>
            <span style={{ color: dna.textColor, opacity: 0.85 }}>{pageLabel}</span>
          </footer>
        )}
      </>
    );
  };

  // 1. COVER SHEET
  if (sheet.kind === 'cover') {
    const coverImg = snapshot.coverImage;
    const isLight = dna.themeMode === 'light';
    const yearSpan = new Date(snapshot.capturedAt || Date.now()).getFullYear();

    return (
      <article style={sheetStyle}>
        {isA4 ? (
          <div className="flex flex-col h-full justify-between" style={{ padding: '56px 52px' }}>
            <div className="flex items-center justify-between text-[11px] tracking-wider" style={{ color: dna.mutedColor }}>
              <span>{snapshot.authorName}</span>
              <span className="font-mono tabular-nums">PORTFOLIO EDITION · {yearSpan}</span>
            </div>

            <div className="my-8 flex-1 flex flex-col justify-between gap-8 min-h-0">
              <div>
                <h1
                  className="font-semibold tracking-tight leading-[1.12]"
                  style={{
                    fontFamily: dna.fontFamily,
                    fontSize: '46px',
                    color: dna.textColor,
                    textWrap: 'balance',
                  }}
                >
                  {snapshot.siteTitle}
                </h1>
                <p
                  className="mt-4 text-[15px] leading-relaxed max-w-[540px]"
                  style={{ color: dna.mutedColor }}
                >
                  {snapshot.siteSubtitle}
                </p>
              </div>

              {coverImg && (
                <div className="flex-1 min-h-0">
                  <MediaFrame
                    media={coverImg}
                    dna={dna}
                    inheritRadius={bindingSettings.inheritRadius}
                    className="h-full"
                  />
                </div>
              )}
            </div>

            <div
              className="pt-5 flex items-end justify-between text-[12px]"
              style={{ borderTop: `1px solid ${dna.borderColor}`, color: dna.mutedColor }}
            >
              <div>
                <div className="font-medium" style={{ color: dna.textColor }}>
                  {snapshot.authorName}
                </div>
                {snapshot.authorRole && <div className="mt-0.5 text-[11px]">{snapshot.authorRole}</div>}
              </div>
              <div className="text-right font-mono tabular-nums text-[11px]">
                <span style={{ color: dna.accentColor }}>●</span>{' '}
                {snapshot.colophon.website.replace(/^https?:\/\//, '') || 'Selected Works'}
              </div>
            </div>
          </div>
        ) : (
          /* 16:9 Cover: Respects Dark Full-Bleed vs Light Card Archetype */
          !isLight && coverImg ? (
            <div className="relative w-full h-full flex flex-col justify-between">
              <div className="absolute inset-0">
                <MediaFrame
                  media={coverImg}
                  dna={dna}
                  inheritRadius={false}
                  fullBleed
                  className="w-full h-full"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(10,10,12,0.88) 0%, rgba(10,10,12,0.58) 48%, rgba(10,10,12,0.22) 100%)',
                  }}
                />
              </div>

              <div
                className="relative z-10 flex items-center justify-between text-[11.5px] tracking-wider"
                style={{ padding: '38px 56px 0', color: 'rgba(240,239,234,0.72)' }}
              >
                <span>{snapshot.authorName}</span>
                <span className="font-mono tabular-nums">SELECTED ARCHIVE · {yearSpan}</span>
              </div>

              <div className="relative z-10 max-w-[660px]" style={{ padding: '0 56px' }}>
                <div
                  className="w-10 h-[2px] mb-6"
                  style={{ backgroundColor: dna.accentColor }}
                />
                <h1
                  className="font-semibold tracking-tight leading-[1.12]"
                  style={{
                    fontFamily: dna.fontFamily,
                    fontSize: '50px',
                    color: '#F5F4F0',
                    textWrap: 'balance',
                  }}
                >
                  {snapshot.siteTitle}
                </h1>
                <p
                  className="mt-4 text-[15px] leading-relaxed max-w-[520px]"
                  style={{ color: 'rgba(240,239,234,0.78)' }}
                >
                  {snapshot.siteSubtitle}
                </p>
              </div>

              <div
                className="relative z-10 flex items-center justify-between text-[12px]"
                style={{
                  padding: '0 56px 38px',
                  color: 'rgba(240,239,234,0.72)',
                }}
              >
                <span>{snapshot.authorRole || snapshot.colophon.location}</span>
                <span className="font-mono tabular-nums">
                  {snapshot.colophon.website.replace(/^https?:\/\//, '')}
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-12 h-full gap-10" style={{ padding: '44px 56px' }}>
              <div className="col-span-5 flex flex-col justify-between py-2">
                <div className="text-[11px] font-mono tabular-nums tracking-wider" style={{ color: dna.mutedColor }}>
                  PORTFOLIO EDITION · {yearSpan}
                </div>

                <div>
                  <div
                    className="w-8 h-[2px] mb-5"
                    style={{ backgroundColor: dna.accentColor }}
                  />
                  <h1
                    className="font-semibold tracking-tight leading-[1.15]"
                    style={{
                      fontFamily: dna.fontFamily,
                      fontSize: '40px',
                      color: dna.textColor,
                      textWrap: 'balance',
                    }}
                  >
                    {snapshot.siteTitle}
                  </h1>
                  <p
                    className="mt-4 text-[14px] leading-relaxed"
                    style={{ color: dna.mutedColor }}
                  >
                    {snapshot.siteSubtitle}
                  </p>
                </div>

                <div
                  className="pt-4 text-[12px]"
                  style={{ borderTop: `1px solid ${dna.borderColor}` }}
                >
                  <div className="font-medium" style={{ color: dna.textColor }}>
                    {snapshot.authorName}
                  </div>
                  {snapshot.authorRole && (
                    <div className="mt-0.5 text-[11.5px]" style={{ color: dna.mutedColor }}>
                      {snapshot.authorRole}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-span-7 h-full min-h-0">
                {coverImg ? (
                  <MediaFrame
                    media={coverImg}
                    dna={dna}
                    inheritRadius={bindingSettings.inheritRadius}
                    className="h-full"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      backgroundColor: dna.surfaceColor,
                      borderRadius: `${dna.borderRadius}px`,
                      border: `1px solid ${dna.borderColor}`,
                      color: dna.mutedColor,
                    }}
                  >
                    {snapshot.siteTitle}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </article>
    );
  }

  // 2. ABOUT & MANIFESTO SHEET
  if (sheet.kind === 'about') {
    const { about } = snapshot;
    const hasPortrait = Boolean(about.portrait);

    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col justify-between"
          style={{
            padding: `${padY} ${padX} ${bindingSettings.showPageNumbers ? 54 : 42}px`,
          }}
        >
          <div className={`grid gap-10 flex-1 min-h-0 ${isA4 ? 'grid-cols-1' : 'grid-cols-12'}`}>
            <div
              className={`flex flex-col justify-between ${
                isA4 ? '' : hasPortrait ? 'col-span-7' : 'col-span-8'
              }`}
            >
              <div>
                <div
                  className="text-[11px] font-mono tracking-wider uppercase"
                  style={{ color: dna.accentColor }}
                >
                  {about.subheading || 'About & Manifesto'}
                </div>
                <h2
                  className="mt-3 font-semibold tracking-tight leading-snug"
                  style={{
                    fontFamily: dna.fontFamily,
                    fontSize: isA4 ? '32px' : '30px',
                    color: dna.textColor,
                    textWrap: 'balance',
                  }}
                >
                  {about.heading}
                </h2>

                <div className="mt-6 space-y-4">
                  {about.paragraphs.length > 0 ? (
                    about.paragraphs.map((para, idx) => (
                      <p
                        key={idx}
                        className="text-[13.5px] leading-[1.82]"
                        style={{ color: dna.textColor, opacity: 0.9 }}
                      >
                        {para}
                      </p>
                    ))
                  ) : (
                    <p className="text-[13.5px] leading-relaxed" style={{ color: dna.mutedColor }}>
                      可在右侧检查器中补充个人简介、创作理念与核心实践方向。
                    </p>
                  )}
                </div>
              </div>

              {about.highlights.length > 0 && (
                <div
                  className="mt-8 pt-6 grid grid-cols-2 gap-x-8 gap-y-4"
                  style={{ borderTop: `1px solid ${dna.borderColor}` }}
                >
                  {about.highlights.map((item, idx) => (
                    <div key={idx}>
                      <div className="text-[10.5px] tracking-wide" style={{ color: dna.mutedColor }}>
                        {item.label}
                      </div>
                      <div
                        className="mt-1 text-[12.5px] font-medium leading-snug"
                        style={{ color: dna.textColor }}
                      >
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {hasPortrait && about.portrait && (
              <div className={`${isA4 ? 'h-[360px]' : 'col-span-5 h-full'} min-h-0`}>
                <MediaFrame
                  media={about.portrait}
                  dna={dna}
                  inheritRadius={bindingSettings.inheritRadius}
                  className="h-full"
                />
              </div>
            )}

            {!hasPortrait && !isA4 && (
              <div
                className="col-span-4 flex flex-col justify-end p-7"
                style={{
                  backgroundColor: dna.surfaceColor,
                  borderRadius: `${dna.borderRadius}px`,
                  border: `1px solid ${dna.borderColor}`,
                }}
              >
                <div className="text-[11px] font-mono tracking-wider" style={{ color: dna.accentColor }}>
                  PRACTICE PROFILE
                </div>
                <div
                  className="mt-3 text-[20px] font-medium leading-snug"
                  style={{ fontFamily: dna.fontFamily }}
                >
                  {snapshot.authorName}
                </div>
                {snapshot.authorRole && (
                  <div className="mt-1.5 text-[12.5px]" style={{ color: dna.mutedColor }}>
                    {snapshot.authorRole}
                  </div>
                )}
                {snapshot.colophon.location && (
                  <div
                    className="mt-6 pt-4 text-[11.5px]"
                    style={{ borderTop: `1px solid ${dna.borderColor}`, color: dna.mutedColor }}
                  >
                    {snapshot.colophon.location}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  }

  // 3. TABLE OF CONTENTS (INDEX) SHEET — High-order editorial index with live page numbers
  if (sheet.kind === 'toc') {
    const entries = sheet.tocEntries || [];
    const useTwoColumns = !isA4 && entries.length > 7;

    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{
            padding: `${padY} ${padX} ${bindingSettings.showPageNumbers ? 54 : 42}px`,
          }}
        >
          <div className="flex items-baseline justify-between pb-5" style={{ borderBottom: `1px solid ${dna.borderColor}` }}>
            <div>
              <span className="text-[11px] font-mono tracking-widest uppercase" style={{ color: dna.accentColor }}>
                Contents / Index
              </span>
              <h2
                className="mt-1.5 font-semibold tracking-tight"
                style={{ fontFamily: dna.fontFamily, fontSize: isA4 ? '32px' : '28px' }}
              >
                总目录
              </h2>
            </div>
            <div className="text-[11.5px] font-mono tabular-nums" style={{ color: dna.mutedColor }}>
              共 {totalPages} 页 · {snapshot.projects.filter((p) => p.visible).length} 件收录作品
            </div>
          </div>

          <div
            className={`mt-6 flex-1 min-h-0 ${
              useTwoColumns ? 'grid grid-cols-2 gap-x-12 content-start' : 'flex flex-col'
            }`}
          >
            {entries.map((entry, idx) => {
              const isChapter = entry.kind === 'chapter';
              const isProject = entry.kind === 'project';
              return (
                <div
                  key={`${entry.kind}-${entry.nodeId || idx}`}
                  className={`flex items-baseline justify-between gap-4 ${
                    isChapter ? 'mt-4 first:mt-0 pt-2.5 pb-1.5' : 'py-2'
                  }`}
                  style={{
                    borderBottom: isChapter
                      ? `1px solid ${dna.borderColor}`
                      : `1px dotted ${dna.borderColor}`,
                    paddingLeft: isProject ? '18px' : '0px',
                  }}
                >
                  <div className="min-w-0 flex items-baseline gap-2.5">
                    {entry.indexNumber && (
                      <span
                        className="text-[11px] font-mono tabular-nums shrink-0"
                        style={{ color: dna.accentColor }}
                      >
                        {entry.indexNumber}
                      </span>
                    )}
                    <span
                      className={`truncate ${
                        isChapter
                          ? 'text-[14px] font-semibold'
                          : isProject
                            ? 'text-[13px]'
                            : 'text-[13.5px] font-medium'
                      }`}
                      style={{
                        fontFamily: isChapter ? dna.fontFamily : dna.bodyFontFamily,
                        color: dna.textColor,
                      }}
                    >
                      {entry.label}
                    </span>
                    {entry.sublabel && (
                      <span
                        className="text-[11px] truncate hidden sm:inline"
                        style={{ color: dna.mutedColor }}
                      >
                        {entry.sublabel}
                      </span>
                    )}
                  </div>
                  <span
                    className="text-[12px] font-mono tabular-nums shrink-0"
                    style={{ color: isChapter ? dna.accentColor : dna.mutedColor }}
                  >
                    {String(entry.pageNumber).padStart(2, '0')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </article>
    );
  }

  // 4. CHAPTER DIVIDER SHEET — Generous whitespace, chapter number, bilingual title & curatorial note
  if (sheet.kind === 'chapter' && sheet.chapter) {
    const ch = sheet.chapter;
    const works = sheet.chapterProjects || [];

    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col justify-between"
          style={{
            padding: `${isA4 ? 76 : 56}px ${padX} ${bindingSettings.showPageNumbers ? 64 : 52}px`,
          }}
        >
          <div className="flex items-center gap-4">
            <span
              className="font-mono tabular-nums leading-none"
              style={{ fontSize: isA4 ? '44px' : '40px', color: dna.accentColor }}
            >
              {sheet.chapterIndex}
            </span>
            <div className="h-[1px] flex-1" style={{ backgroundColor: dna.borderColor }} />
            <span className="text-[11px] font-mono tracking-widest uppercase" style={{ color: dna.mutedColor }}>
              CHAPTER {sheet.chapterIndex}
            </span>
          </div>

          <div className="max-w-[660px] my-auto py-8">
            <h2
              className="font-semibold tracking-tight leading-[1.18]"
              style={{
                fontFamily: dna.fontFamily,
                fontSize: isA4 ? '42px' : '40px',
                color: dna.textColor,
                textWrap: 'balance',
              }}
            >
              {ch.titleZh}
            </h2>
            {ch.titleEn && (
              <div
                className="mt-2.5 text-[18px] tracking-wide"
                style={{ fontFamily: dna.fontFamily, color: dna.mutedColor }}
              >
                {ch.titleEn}
              </div>
            )}
            {ch.statement && (
              <p
                className="mt-7 text-[14px] leading-[1.85] max-w-[540px]"
                style={{ color: dna.textColor, opacity: 0.84 }}
              >
                {ch.statement}
              </p>
            )}
          </div>

          {works.length > 0 && (
            <div
              className="pt-5 grid gap-x-8 gap-y-2.5"
              style={{
                borderTop: `1px solid ${dna.borderColor}`,
                gridTemplateColumns: isA4 ? '1fr' : 'repeat(2, minmax(0, 1fr))',
              }}
            >
              {works.map(({ project, pageNumber }) => (
                <div key={project.id} className="flex items-baseline justify-between gap-4 text-[12px]">
                  <span className="truncate font-medium" style={{ color: dna.textColor }}>
                    {project.title}
                    {project.year && (
                      <span className="ml-2 font-normal" style={{ color: dna.mutedColor }}>
                        {project.year}
                      </span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums shrink-0" style={{ color: dna.mutedColor }}>
                    p.{String(pageNumber).padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>
    );
  }

  // 5. PRINT-ONLY PAGE (CV / Cover Letter)
  if (sheet.kind === 'print-only' && sheet.printOnlyPage) {
    const pp = sheet.printOnlyPage;
    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col justify-between"
          style={{
            padding: `${padY} ${padX} ${bindingSettings.showPageNumbers ? 56 : 44}px`,
          }}
        >
          <div>
            <div className="text-[11px] font-mono tracking-wider uppercase" style={{ color: dna.accentColor }}>
              {pp.kind === 'cv' ? 'Curriculum Vitae · Print Exclusive' : 'Submission Note · Print Exclusive'}
            </div>
            <h2
              className="mt-2 font-semibold tracking-tight"
              style={{ fontFamily: dna.fontFamily, fontSize: isA4 ? '30px' : '27px' }}
            >
              {pp.title}
            </h2>
            {pp.subtitle && (
              <div className="mt-1 text-[12.5px]" style={{ color: dna.mutedColor }}>
                {pp.subtitle}
              </div>
            )}

            <div className="mt-6 pt-5" style={{ borderTop: `1px solid ${dna.borderColor}` }}>
              {pp.recipient && (
                <div className="mb-4 text-[13.5px] font-medium" style={{ color: dna.textColor }}>
                  {pp.recipient}
                </div>
              )}

              {pp.body && (
                <div className="space-y-3.5 max-w-[680px]">
                  {pp.body.split('\n').filter(Boolean).map((line, idx) => (
                    <p
                      key={idx}
                      className="text-[13.5px] leading-[1.82]"
                      style={{ color: dna.textColor, opacity: 0.9 }}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              )}

              {pp.sections && pp.sections.length > 0 && (
                <div
                  className={`mt-6 grid gap-8 ${isA4 ? 'grid-cols-1' : 'grid-cols-2'}`}
                >
                  {pp.sections.map((sec, sIdx) => (
                    <div key={sIdx}>
                      <h3
                        className="text-[12px] font-semibold tracking-wide pb-2 mb-3.5"
                        style={{
                          color: dna.accentColor,
                          borderBottom: `1px solid ${dna.borderColor}`,
                        }}
                      >
                        {sec.heading}
                      </h3>
                      <div className="space-y-4">
                        {sec.items.map((entry, eIdx) => (
                          <div key={eIdx} className="print-avoid-break">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[13px] font-medium" style={{ color: dna.textColor }}>
                                {entry.title}
                              </span>
                              <span
                                className="text-[11px] font-mono tabular-nums shrink-0"
                                style={{ color: dna.mutedColor }}
                              >
                                {entry.period}
                              </span>
                            </div>
                            <p
                              className="mt-1 text-[12px] leading-relaxed"
                              style={{ color: dna.mutedColor }}
                            >
                              {entry.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            className="pt-4 flex items-center justify-between text-[11.5px]"
            style={{ borderTop: `1px solid ${dna.borderColor}`, color: dna.mutedColor }}
          >
            <span>{snapshot.authorName}</span>
            <span>{snapshot.colophon.email || snapshot.colophon.website}</span>
          </div>
        </div>
      </article>
    );
  }

  // 6. PAIRED COMPACT PROJECTS (when forceProjectPageBreak === false)
  if (sheet.kind === 'project-pair' && sheet.pairedProjects) {
    const [p1, p2] = sheet.pairedProjects;
    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className={`flex-1 min-h-0 grid gap-8 ${isA4 ? 'grid-rows-2 grid-cols-1' : 'grid-cols-2'}`}
          style={{
            padding: `${padY} ${padX} ${bindingSettings.showPageNumbers ? 56 : 42}px`,
          }}
        >
          {[p1, p2].map((proj) => {
            const hero = getOrderedVisibleMedia(proj)[0];
            const metaLine = [proj.year, proj.role, proj.scale].filter(Boolean).join(' · ');
            return (
              <div
                key={proj.id}
                className="print-avoid-break flex flex-col min-h-0 p-5"
                style={{
                  backgroundColor: dna.surfaceColor,
                  borderRadius: `${dna.borderRadius}px`,
                  border: `1px solid ${dna.borderColor}`,
                }}
              >
                {hero && (
                  <div className="h-[54%] min-h-0 mb-4">
                    <MediaFrame
                      media={hero}
                      dna={dna}
                      inheritRadius={bindingSettings.inheritRadius}
                      compactCaption
                      className="h-full"
                    />
                  </div>
                )}
                <div className="flex flex-col flex-1 min-h-0">
                  {metaLine && (
                    <div className="text-[11px] font-mono tabular-nums" style={{ color: dna.mutedColor }}>
                      {metaLine}
                    </div>
                  )}
                  <h3
                    className="mt-1.5 text-[20px] font-semibold tracking-tight leading-snug"
                    style={{ fontFamily: dna.fontFamily }}
                  >
                    {proj.title}
                  </h3>
                  {proj.subtitle && (
                    <div className="text-[12px] mt-0.5" style={{ color: dna.mutedColor }}>
                      {proj.subtitle}
                    </div>
                  )}
                  <p
                    className="mt-3 text-[12.5px] leading-[1.7] line-clamp-4"
                    style={{ color: dna.textColor, opacity: 0.88 }}
                  >
                    {proj.summary}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </article>
    );
  }

  // 7. PROJECT MAIN SHEET (3 micro-surgical modes: hero-bleed / original-flow / equal-height-grid)
  if (sheet.kind === 'project' && sheet.project) {
    const proj = sheet.project;
    const mediaList = sheet.plateMedia || [];
    const metaParts = [proj.year, proj.role, proj.scale].filter(Boolean);
    const safeUrl = sanitizeHref(proj.sourceUrl);

    // MODE A: Hero Full-Bleed Framing (首图满出血装裱)
    if (proj.layoutMode === 'hero-bleed' && mediaList[0]) {
      const hero = mediaList[0];
      return (
        <article style={sheetStyle}>
          <div
            className="relative w-full shrink-0"
            style={{ height: isA4 ? '56%' : '62%' }}
          >
            <MediaFrame
              media={hero}
              dna={dna}
              inheritRadius={false}
              fullBleed
              className="w-full h-full"
            />
            {bindingSettings.showRunningHeader && (
              <div
                className="absolute top-0 inset-x-0 flex items-center justify-between text-[10.5px] tracking-wide"
                style={{
                  padding: `18px ${padX}`,
                  background: 'linear-gradient(to bottom, rgba(10,10,12,0.55), transparent)',
                  color: 'rgba(245,244,240,0.9)',
                }}
              >
                <span>{snapshot.siteTitle}</span>
                <span>{sheet.runningTitle}</span>
              </div>
            )}
          </div>

          <div
            className="flex-1 min-h-0 flex flex-col justify-between"
            style={{
              padding: `${isA4 ? 32 : 24}px ${padX} ${bindingSettings.showPageNumbers ? 48 : 30}px`,
            }}
          >
            <div className={`grid gap-8 ${isA4 ? 'grid-cols-1' : 'grid-cols-12'}`}>
              <div className={isA4 ? '' : 'col-span-5'}>
                {metaParts.length > 0 && (
                  <div className="text-[11px] font-mono tabular-nums" style={{ color: dna.accentColor }}>
                    {metaParts.join(' · ')}
                  </div>
                )}
                <h2
                  className="mt-1.5 font-semibold tracking-tight leading-snug"
                  style={{
                    fontFamily: dna.fontFamily,
                    fontSize: isA4 ? '30px' : '26px',
                    textWrap: 'balance',
                  }}
                >
                  {proj.title}
                </h2>
                {proj.subtitle && (
                  <div className="mt-1 text-[13px]" style={{ color: dna.mutedColor }}>
                    {proj.subtitle}
                  </div>
                )}
                {proj.tags.length > 0 && (
                  <div className="mt-3 text-[11px]" style={{ color: dna.mutedColor }}>
                    {proj.tags.join('  /  ')}
                  </div>
                )}
              </div>

              <div className={`${isA4 ? '' : 'col-span-7'} space-y-2.5`}>
                {proj.summary && (
                  <p className="text-[13px] leading-[1.78]" style={{ color: dna.textColor, opacity: 0.92 }}>
                    {proj.summary}
                  </p>
                )}
                {proj.paragraphs[0] && (
                  <p className="text-[12.5px] leading-[1.75]" style={{ color: dna.mutedColor }}>
                    {proj.paragraphs[0]}
                  </p>
                )}
                {safeUrl && (
                  <div className="pt-1">
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono hover:underline"
                      style={{ color: dna.accentColor }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span>{safeUrl.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>

          {bindingSettings.showPageNumbers && (
            <footer
              className="absolute bottom-0 inset-x-0 flex items-center justify-between pointer-events-none text-[10.5px] font-mono tabular-nums"
              style={{ padding: `10px ${padX} 16px`, color: dna.mutedColor }}
            >
              <span className="opacity-75">{hero.caption || snapshot.authorName}</span>
              <span style={{ color: dna.textColor, opacity: 0.85 }}>{pageLabel}</span>
            </footer>
          )}
        </article>
      );
    }

    // MODE B: Equal-Height Side-by-Side Grid (多图等高并置 · 防腰斩)
    if (proj.layoutMode === 'equal-height-grid') {
      const colCount = Math.max(1, Math.min(mediaList.length, isA4 ? 2 : 3));
      return (
        <article style={sheetStyle}>
          {renderRunningChrome()}
          <div
            className="flex-1 min-h-0 flex flex-col gap-6"
            style={{
              padding: `${isA4 ? 32 : 26}px ${padX} ${bindingSettings.showPageNumbers ? 52 : 36}px`,
            }}
          >
            <div
              className={`grid gap-6 pb-4 shrink-0 ${isA4 ? 'grid-cols-1' : 'grid-cols-12'}`}
              style={{ borderBottom: `1px solid ${dna.borderColor}` }}
            >
              <div className={isA4 ? '' : 'col-span-5'}>
                {metaParts.length > 0 && (
                  <div className="text-[11px] font-mono tabular-nums" style={{ color: dna.accentColor }}>
                    {metaParts.join(' · ')}
                  </div>
                )}
                <h2
                  className="mt-1 font-semibold tracking-tight leading-snug"
                  style={{ fontFamily: dna.fontFamily, fontSize: isA4 ? '28px' : '24px' }}
                >
                  {proj.title}
                </h2>
                {proj.subtitle && (
                  <div className="mt-0.5 text-[12.5px]" style={{ color: dna.mutedColor }}>
                    {proj.subtitle}
                  </div>
                )}
              </div>
              <div className={isA4 ? '' : 'col-span-7'}>
                <p className="text-[12.5px] leading-[1.75]" style={{ color: dna.textColor, opacity: 0.9 }}>
                  {proj.summary}
                </p>
                {proj.tags.length > 0 && (
                  <div className="mt-2 text-[11px]" style={{ color: dna.mutedColor }}>
                    {proj.tags.join(' · ')}
                  </div>
                )}
              </div>
            </div>

            {mediaList.length > 0 && (
              <div
                className="flex-1 min-h-0 grid gap-5 print-avoid-break"
                style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
              >
                {mediaList.map((m) => (
                  <MediaFrame
                    key={m.id}
                    media={m}
                    dna={dna}
                    inheritRadius={bindingSettings.inheritRadius}
                    compactCaption
                    className="h-full"
                  />
                ))}
              </div>
            )}
          </div>
        </article>
      );
    }

    // MODE C (Default): Original Proportion Flow (尊重原比例流式 — smart portrait pairing!)
    const bothPortrait =
      mediaList.length === 2 && mediaList.every((m) => m.aspectRatio < 0.9);
    const hasTwoMixed = mediaList.length === 2 && !bothPortrait;

    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col"
          style={{
            padding: `${isA4 ? 34 : 26}px ${padX} ${bindingSettings.showPageNumbers ? 52 : 36}px`,
          }}
        >
          {isA4 ? (
            <div className="flex flex-col h-full gap-6 min-h-0">
              <div className="shrink-0">
                {metaParts.length > 0 && (
                  <div className="text-[11px] font-mono tabular-nums" style={{ color: dna.accentColor }}>
                    {metaParts.join(' · ')}
                  </div>
                )}
                <h2
                  className="mt-1.5 font-semibold tracking-tight leading-snug"
                  style={{ fontFamily: dna.fontFamily, fontSize: '30px' }}
                >
                  {proj.title}
                </h2>
                {proj.subtitle && (
                  <div className="mt-0.5 text-[13px]" style={{ color: dna.mutedColor }}>
                    {proj.subtitle}
                  </div>
                )}
                <p className="mt-4 text-[13px] leading-[1.8]" style={{ color: dna.textColor, opacity: 0.92 }}>
                  {proj.summary}
                </p>
                {proj.paragraphs[0] && (
                  <p className="mt-2.5 text-[12.5px] leading-[1.78]" style={{ color: dna.mutedColor }}>
                    {proj.paragraphs[0]}
                  </p>
                )}
              </div>

              {mediaList.length > 0 && (
                <div
                  className={`flex-1 min-h-0 grid gap-5 print-avoid-break ${
                    bothPortrait
                      ? 'grid-cols-2'
                      : mediaList.length === 2
                        ? 'grid-rows-2 grid-cols-1'
                        : 'grid-cols-1'
                  }`}
                >
                  {mediaList.map((m) => (
                    <MediaFrame
                      key={m.id}
                      media={m}
                      dna={dna}
                      inheritRadius={bindingSettings.inheritRadius}
                      className="h-full"
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* 16:9 Split respecting original card/media proportions */
            <div className="grid grid-cols-12 gap-8 flex-1 min-h-0">
              <div className="col-span-4 flex flex-col justify-between min-h-0">
                <div>
                  {metaParts.length > 0 && (
                    <div className="text-[11px] font-mono tabular-nums" style={{ color: dna.accentColor }}>
                      {metaParts.join(' · ')}
                    </div>
                  )}
                  <h2
                    className="mt-2 font-semibold tracking-tight leading-snug"
                    style={{
                      fontFamily: dna.fontFamily,
                      fontSize: '25px',
                      textWrap: 'balance',
                    }}
                  >
                    {proj.title}
                  </h2>
                  {proj.subtitle && (
                    <div className="mt-1 text-[12.5px]" style={{ color: dna.mutedColor }}>
                      {proj.subtitle}
                    </div>
                  )}

                  <div
                    className="mt-4 pt-4 space-y-3"
                    style={{ borderTop: `1px solid ${dna.borderColor}` }}
                  >
                    {proj.summary && (
                      <p className="text-[12.5px] leading-[1.78]" style={{ color: dna.textColor, opacity: 0.92 }}>
                        {proj.summary}
                      </p>
                    )}
                    {proj.paragraphs[0] && (
                      <p className="text-[12px] leading-[1.75]" style={{ color: dna.mutedColor }}>
                        {proj.paragraphs[0]}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 space-y-1.5">
                  {proj.tags.length > 0 && (
                    <div className="text-[11px]" style={{ color: dna.mutedColor }}>
                      {proj.tags.join(' · ')}
                    </div>
                  )}
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono hover:underline"
                      style={{ color: dna.accentColor }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="truncate max-w-[260px]">{safeUrl.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  )}
                </div>
              </div>

              <div className="col-span-8 min-h-0 flex flex-col">
                {mediaList.length === 1 && (
                  <MediaFrame
                    media={mediaList[0]}
                    dna={dna}
                    inheritRadius={bindingSettings.inheritRadius}
                    className="h-full"
                  />
                )}
                {bothPortrait && (
                  <div className="grid grid-cols-2 gap-5 h-full min-h-0">
                    {mediaList.map((m) => (
                      <MediaFrame
                        key={m.id}
                        media={m}
                        dna={dna}
                        inheritRadius={bindingSettings.inheritRadius}
                        compactCaption
                        className="h-full"
                      />
                    ))}
                  </div>
                )}
                {hasTwoMixed && (
                  <div className="grid grid-cols-12 gap-5 h-full min-h-0">
                    <div className={mediaList[1].aspectRatio < 0.9 ? 'col-span-7 h-full min-h-0' : 'col-span-6 h-full min-h-0'}>
                      <MediaFrame
                        media={mediaList[0]}
                        dna={dna}
                        inheritRadius={bindingSettings.inheritRadius}
                        compactCaption
                        className="h-full"
                      />
                    </div>
                    <div className={mediaList[1].aspectRatio < 0.9 ? 'col-span-5 h-full min-h-0' : 'col-span-6 h-full min-h-0'}>
                      <MediaFrame
                        media={mediaList[1]}
                        dna={dna}
                        inheritRadius={bindingSettings.inheritRadius}
                        compactCaption
                        className="h-full"
                      />
                    </div>
                  </div>
                )}
                {mediaList.length === 0 && (
                  <div
                    className="w-full h-full flex items-center justify-center text-[13px]"
                    style={{
                      backgroundColor: dna.surfaceColor,
                      borderRadius: `${dna.borderRadius}px`,
                      border: `1px solid ${dna.borderColor}`,
                      color: dna.mutedColor,
                    }}
                  >
                    暂无可见图版
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </article>
    );
  }

  // 8. PROJECT CONTINUATION PLATE SHEET (图版续页 — Automatic anti-clipping overflow sheet)
  if (sheet.kind === 'project-plate' && sheet.project) {
    const plates = sheet.plateMedia || [];
    const hasPortrait = plates.some((m) => m.aspectRatio < 0.9);
    const twoCols = plates.length >= 2 && (!isA4 || hasPortrait);

    return (
      <article style={sheetStyle}>
        {renderRunningChrome()}
        <div
          className="flex-1 min-h-0 flex flex-col gap-4"
          style={{
            padding: `${isA4 ? 28 : 22}px ${padX} ${bindingSettings.showPageNumbers ? 52 : 36}px`,
          }}
        >
          <div className="flex items-baseline justify-between shrink-0">
            <div className="flex items-baseline gap-3 min-w-0">
              <span className="text-[14px] font-semibold truncate" style={{ fontFamily: dna.fontFamily }}>
                {sheet.project.title}
              </span>
              <span className="text-[11px] font-mono shrink-0" style={{ color: dna.mutedColor }}>
                图版续页 · Plate {sheet.plateIndex || 2}
              </span>
            </div>
            {sheet.project.year && (
              <span className="text-[11px] font-mono tabular-nums" style={{ color: dna.mutedColor }}>
                {sheet.project.year}
              </span>
            )}
          </div>

          <div
            className={`flex-1 min-h-0 grid gap-5 print-avoid-break ${
              twoCols
                ? 'grid-cols-2'
                : plates.length === 2
                  ? 'grid-rows-2 grid-cols-1'
                  : 'grid-cols-1'
            }`}
          >
            {plates.map((m) => (
              <MediaFrame
                key={m.id}
                media={m}
                dna={dna}
                inheritRadius={bindingSettings.inheritRadius}
                className="h-full"
              />
            ))}
          </div>
        </div>
      </article>
    );
  }

  // 9. COLOPHON (封底联络 + 纯 SVG 矢量二维码)
  const { colophon } = snapshot;
  const qrTarget = colophon.website || snapshot.url || 'https://example.com';

  return (
    <article style={sheetStyle}>
      {renderRunningChrome()}
      <div
        className="flex-1 min-h-0 flex flex-col justify-between"
        style={{
          padding: `${isA4 ? 64 : 48}px ${padX} ${bindingSettings.showPageNumbers ? 58 : 44}px`,
        }}
      >
        <div>
          <div className="text-[11px] font-mono tracking-widest uppercase" style={{ color: dna.accentColor }}>
            Colophon & Contact
          </div>
          <h2
            className="mt-2 font-semibold tracking-tight"
            style={{ fontFamily: dna.fontFamily, fontSize: isA4 ? '36px' : '32px' }}
          >
            {snapshot.authorName}
          </h2>
          {snapshot.authorRole && (
            <p className="mt-1.5 text-[14px]" style={{ color: dna.mutedColor }}>
              {snapshot.authorRole}
            </p>
          )}
        </div>

        <div
          className={`grid gap-10 items-end ${isA4 ? 'grid-cols-1' : 'grid-cols-12'}`}
        >
          <div className={`${isA4 ? '' : 'col-span-7'} space-y-5`}>
            <div
              className="grid grid-cols-2 gap-x-8 gap-y-4 py-5"
              style={{
                borderTop: `1px solid ${dna.borderColor}`,
                borderBottom: `1px solid ${dna.borderColor}`,
              }}
            >
              {colophon.email && (
                <div>
                  <div className="text-[10.5px] font-mono uppercase" style={{ color: dna.mutedColor }}>
                    Email
                  </div>
                  <a
                    href={`mailto:${colophon.email}`}
                    className="mt-1 block text-[13px] font-medium hover:underline break-all"
                    style={{ color: dna.textColor }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {colophon.email}
                  </a>
                </div>
              )}

              {colophon.website && (
                <div>
                  <div className="text-[10.5px] font-mono uppercase" style={{ color: dna.mutedColor }}>
                    Website
                  </div>
                  <a
                    href={sanitizeHref(colophon.website) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 block text-[13px] font-medium hover:underline break-all"
                    style={{ color: dna.accentColor }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {colophon.website.replace(/^https?:\/\//, '')}
                  </a>
                </div>
              )}

              {colophon.location && (
                <div className="col-span-2">
                  <div className="text-[10.5px] font-mono uppercase" style={{ color: dna.mutedColor }}>
                    Location
                  </div>
                  <div className="mt-1 text-[13px]" style={{ color: dna.textColor }}>
                    {colophon.location}
                  </div>
                </div>
              )}
            </div>

            {colophon.socials.length > 0 && (
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-[12px]">
                {colophon.socials.map((soc, idx) => (
                  <div key={idx}>
                    <span style={{ color: dna.mutedColor }}>{soc.label}</span>
                    <span className="mx-1.5 opacity-40">/</span>
                    <span style={{ color: dna.textColor }}>{soc.value}</span>
                  </div>
                ))}
              </div>
            )}

            {colophon.note && (
              <p className="text-[12px] leading-[1.8] max-w-[480px]" style={{ color: dna.mutedColor }}>
                {colophon.note}
              </p>
            )}
          </div>

          <div
            className={`${isA4 ? '' : 'col-span-5'} flex items-center gap-5 p-5`}
            style={{
              backgroundColor: dna.surfaceColor,
              borderRadius: `${dna.borderRadius}px`,
              border: `1px solid ${dna.borderColor}`,
            }}
          >
            <div
              className="p-2 shrink-0"
              style={{
                backgroundColor: dna.themeMode === 'dark' ? '#F5F4F0' : dna.bgColor,
                borderRadius: `${Math.max(0, Math.min(dna.borderRadius - 4, 8))}px`,
              }}
            >
              <QrCodeSvg
                value={qrTarget}
                size={96}
                fgColor={dna.themeMode === 'dark' ? '#111113' : dna.textColor}
                bgColor="transparent"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono tracking-wide" style={{ color: dna.accentColor }}>
                LIVE ARCHIVE QR
              </div>
              <div className="mt-1 text-[13px] font-medium leading-snug" style={{ color: dna.textColor }}>
                扫码访问线上原站
              </div>
              <div
                className="mt-1.5 text-[11px] font-mono break-all leading-relaxed"
                style={{ color: dna.mutedColor }}
              >
                {qrTarget.replace(/^https?:\/\//, '')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
