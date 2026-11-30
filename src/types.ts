export type ThemeMode = 'dark' | 'light';

export type PageFormat = '16:9' | 'A4';

export type ProjectLayoutMode = 'original-flow' | 'hero-bleed' | 'equal-height-grid';

export type PaperOverride = 'original' | 'warm-paper' | 'pure-white' | 'obsidian';

export interface DesignDNA {
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  borderColor: string;
  fontFamily: string;
  bodyFontFamily: string;
  borderRadius: number;
  themeMode: ThemeMode;
}

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  src: string;
  posterSrc?: string;
  alt: string;
  caption?: string;
  aspectRatio: number;
  naturalWidth?: number;
  naturalHeight?: number;
  borderRadius?: number;
  timestamp?: string;
  sourceUrl?: string;
  hidden?: boolean;
  isHero?: boolean;
}

export interface ProjectItem {
  id: string;
  chapterId: string;
  title: string;
  subtitle?: string;
  year?: string;
  role?: string;
  scale?: string;
  tags: string[];
  summary: string;
  paragraphs: string[];
  media: MediaItem[];
  sourceUrl?: string;
  visible: boolean;
  layoutMode: ProjectLayoutMode;
}

export interface Chapter {
  id: string;
  titleZh: string;
  titleEn: string;
  statement: string;
  visible: boolean;
}

export interface AboutSection {
  heading: string;
  subheading?: string;
  paragraphs: string[];
  highlights: Array<{ label: string; value: string }>;
  portrait?: MediaItem;
}

export interface ColophonSection {
  email: string;
  website: string;
  location: string;
  socials: Array<{ label: string; value: string }>;
  note: string;
}

export interface PrintOnlyEntry {
  period: string;
  title: string;
  detail: string;
}

export interface PrintOnlySection {
  heading: string;
  items: PrintOnlyEntry[];
}

export interface PrintOnlyPage {
  id: string;
  kind: 'cv' | 'cover-letter' | 'custom';
  title: string;
  subtitle?: string;
  recipient?: string;
  body: string;
  sections?: PrintOnlySection[];
  insertAfter: 'about' | 'toc' | 'end';
  visible: boolean;
}

export interface SiteSnapshot {
  schemaVersion: '1.0';
  capturedAt: string;
  url: string;
  pageType?: 'home' | 'about' | 'project' | 'mixed';
  siteTitle: string;
  siteSubtitle: string;
  authorName: string;
  authorRole?: string;
  designDNA: DesignDNA;
  coverImage?: MediaItem;
  about: AboutSection;
  chapters: Chapter[];
  projects: ProjectItem[];
  colophon: ColophonSection;
}

export interface GlobalBindingSettings {
  pageFormat: PageFormat;
  followOriginalDNA: boolean;
  inheritRadius: boolean;
  radiusOverride: number;
  paperOverride: PaperOverride;
  showRunningHeader: boolean;
  showPageNumbers: boolean;
  forceProjectPageBreak: boolean;
}

export interface BookDocument {
  id: string;
  versionName: string;
  sourceLabel: string;
  snapshot: SiteSnapshot;
  coverVisible: boolean;
  aboutVisible: boolean;
  tocVisible: boolean;
  colophonVisible: boolean;
  printOnlyPages: PrintOnlyPage[];
  bindingSettings: GlobalBindingSettings;
}

export interface SavedVersion {
  id: string;
  name: string;
  savedAt: string;
  pageCount: number;
  doc: BookDocument;
}

export type OutlineNodeType =
  | 'cover'
  | 'about'
  | 'toc'
  | 'chapter'
  | 'project'
  | 'print-only'
  | 'colophon';

export interface SelectedNode {
  type: OutlineNodeType;
  id?: string;
}

export interface PreflightIssue {
  id: string;
  severity: 'warning' | 'info';
  nodeType: OutlineNodeType;
  nodeId?: string;
  nodeTitle: string;
  message: string;
  detail: string;
}

export interface SheetDimensions {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  label: string;
}

export const SHEET_FORMATS: Record<PageFormat, SheetDimensions> = {
  '16:9': {
    widthMm: 297,
    heightMm: 167,
    widthPx: 1122,
    heightPx: 631,
    label: '16:9 屏阅版 (297×167mm)',
  },
  A4: {
    widthMm: 210,
    heightMm: 297,
    widthPx: 794,
    heightPx: 1123,
    label: 'A4 竖版画册 (210×297mm)',
  },
};

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeHref(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return undefined;
}

export function sanitizeMediaSrc(src?: string): string {
  if (!src) return '';
  const trimmed = src.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('assets/')
  ) {
    return trimmed;
  }
  return '';
}

export function normalizeIncomingSnapshot(raw: unknown): SiteSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('JSON 内容不是有效的对象格式，请确认已完整复制捕获脚本输出。');
  }

  const input = raw as Record<string, unknown>;
  const dnaRaw = (input.designDNA && typeof input.designDNA === 'object'
    ? input.designDNA
    : {}) as Record<string, unknown>;

  const themeMode: ThemeMode = dnaRaw.themeMode === 'dark' ? 'dark' : 'light';
  const defaultBg = themeMode === 'dark' ? '#101012' : '#FAF9F6';
  const defaultSurface = themeMode === 'dark' ? '#19191D' : '#FFFFFF';
  const defaultText = themeMode === 'dark' ? '#EFECE6' : '#1B1A18';
  const defaultMuted = themeMode === 'dark' ? '#9C9A93' : '#6A6760';
  const defaultBorder =
    themeMode === 'dark' ? 'rgba(239,236,230,0.14)' : 'rgba(27,26,24,0.11)';

  const designDNA: DesignDNA = {
    bgColor: typeof dnaRaw.bgColor === 'string' && dnaRaw.bgColor ? dnaRaw.bgColor : defaultBg,
    surfaceColor:
      typeof dnaRaw.surfaceColor === 'string' && dnaRaw.surfaceColor
        ? dnaRaw.surfaceColor
        : defaultSurface,
    textColor:
      typeof dnaRaw.textColor === 'string' && dnaRaw.textColor ? dnaRaw.textColor : defaultText,
    mutedColor:
      typeof dnaRaw.mutedColor === 'string' && dnaRaw.mutedColor ? dnaRaw.mutedColor : defaultMuted,
    accentColor:
      typeof dnaRaw.accentColor === 'string' && dnaRaw.accentColor
        ? dnaRaw.accentColor
        : themeMode === 'dark'
          ? '#C89B63'
          : '#C84B2A',
    borderColor:
      typeof dnaRaw.borderColor === 'string' && dnaRaw.borderColor
        ? dnaRaw.borderColor
        : defaultBorder,
    fontFamily:
      typeof dnaRaw.fontFamily === 'string' && dnaRaw.fontFamily
        ? dnaRaw.fontFamily
        : '"Noto Serif SC", "Cormorant Garamond", serif',
    bodyFontFamily:
      typeof dnaRaw.bodyFontFamily === 'string' && dnaRaw.bodyFontFamily
        ? dnaRaw.bodyFontFamily
        : '"Noto Sans SC", "Plus Jakarta Sans", sans-serif',
    borderRadius:
      typeof dnaRaw.borderRadius === 'number' && Number.isFinite(dnaRaw.borderRadius)
        ? Math.max(0, Math.min(32, Math.round(dnaRaw.borderRadius)))
        : 4,
    themeMode,
  };

  const rawChapters = Array.isArray(input.chapters) ? input.chapters : [];
  const chapters: Chapter[] =
    rawChapters.length > 0
      ? rawChapters.map((c, idx) => {
          const ch = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
          return {
            id: typeof ch.id === 'string' && ch.id ? ch.id : createId(`ch-${idx + 1}`),
            titleZh:
              typeof ch.titleZh === 'string' && ch.titleZh
                ? ch.titleZh
                : `章节 ${String(idx + 1).padStart(2, '0')}`,
            titleEn:
              typeof ch.titleEn === 'string' && ch.titleEn ? ch.titleEn : `Selected Works`,
            statement: typeof ch.statement === 'string' ? ch.statement : '',
            visible: ch.visible !== false,
          };
        })
      : [
          {
            id: createId('ch-1'),
            titleZh: '精选作品',
            titleEn: 'Selected Works',
            statement: '从原网站结构自动整理的代表性创作与案例档案。',
            visible: true,
          },
        ];

  const fallbackChapterId = chapters[0].id;
  const validChapterIds = new Set(chapters.map((c) => c.id));

  const normalizeMedia = (m: unknown, idx: number): MediaItem | null => {
    if (!m || typeof m !== 'object') return null;
    const item = m as Record<string, unknown>;
    const type: 'image' | 'video' = item.type === 'video' ? 'video' : 'image';
    const src = sanitizeMediaSrc(typeof item.src === 'string' ? item.src : '');
    const posterSrc = sanitizeMediaSrc(typeof item.posterSrc === 'string' ? item.posterSrc : '');
    if (!src && !posterSrc && type === 'image') return null;
    const natW = typeof item.naturalWidth === 'number' ? item.naturalWidth : undefined;
    const natH = typeof item.naturalHeight === 'number' ? item.naturalHeight : undefined;
    const computedRatio =
      typeof item.aspectRatio === 'number' && item.aspectRatio > 0.2 && item.aspectRatio < 5
        ? item.aspectRatio
        : natW && natH && natH > 0
          ? Number((natW / natH).toFixed(3))
          : 1.5;

    return {
      id: typeof item.id === 'string' && item.id ? item.id : createId(`media-${idx}`),
      type,
      src,
      posterSrc: posterSrc || undefined,
      alt: typeof item.alt === 'string' && item.alt ? item.alt : `作品图版 ${idx + 1}`,
      caption: typeof item.caption === 'string' ? item.caption : undefined,
      aspectRatio: computedRatio,
      naturalWidth: natW,
      naturalHeight: natH,
      borderRadius:
        typeof item.borderRadius === 'number' && Number.isFinite(item.borderRadius)
          ? Math.max(0, Math.min(32, Math.round(item.borderRadius)))
          : designDNA.borderRadius,
      timestamp: typeof item.timestamp === 'string' ? item.timestamp : undefined,
      sourceUrl: sanitizeHref(typeof item.sourceUrl === 'string' ? item.sourceUrl : undefined),
      hidden: Boolean(item.hidden),
      isHero: Boolean(item.isHero),
    };
  };

  const rawProjects = Array.isArray(input.projects) ? input.projects : [];
  const projects: ProjectItem[] = rawProjects.map((p, idx) => {
    const proj = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    const mediaRaw = Array.isArray(proj.media) ? proj.media : [];
    const media = mediaRaw
      .map((m, mIdx) => normalizeMedia(m, mIdx))
      .filter((m): m is MediaItem => m !== null);
    if (media.length > 0 && !media.some((m) => m.isHero)) {
      media[0].isHero = true;
    }

    const chId =
      typeof proj.chapterId === 'string' && validChapterIds.has(proj.chapterId)
        ? proj.chapterId
        : fallbackChapterId;

    const layoutMode: ProjectLayoutMode =
      proj.layoutMode === 'hero-bleed' || proj.layoutMode === 'equal-height-grid'
        ? proj.layoutMode
        : 'original-flow';

    return {
      id: typeof proj.id === 'string' && proj.id ? proj.id : createId(`proj-${idx + 1}`),
      chapterId: chId,
      title:
        typeof proj.title === 'string' && proj.title.trim()
          ? proj.title.trim()
          : `未命名项目 ${idx + 1}`,
      subtitle: typeof proj.subtitle === 'string' ? proj.subtitle.trim() : undefined,
      year: typeof proj.year === 'string' ? proj.year.trim() : undefined,
      role: typeof proj.role === 'string' ? proj.role.trim() : undefined,
      scale: typeof proj.scale === 'string' ? proj.scale.trim() : undefined,
      tags: Array.isArray(proj.tags)
        ? proj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 6)
        : [],
      summary: typeof proj.summary === 'string' ? proj.summary.trim() : '',
      paragraphs: Array.isArray(proj.paragraphs)
        ? proj.paragraphs.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : [],
      media,
      sourceUrl: sanitizeHref(typeof proj.sourceUrl === 'string' ? proj.sourceUrl : undefined),
      visible: proj.visible !== false,
      layoutMode,
    };
  });

  const aboutRaw = (input.about && typeof input.about === 'object'
    ? input.about
    : {}) as Record<string, unknown>;
  const about: AboutSection = {
    heading:
      typeof aboutRaw.heading === 'string' && aboutRaw.heading.trim()
        ? aboutRaw.heading.trim()
        : '关于与创作理念',
    subheading: typeof aboutRaw.subheading === 'string' ? aboutRaw.subheading.trim() : undefined,
    paragraphs: Array.isArray(aboutRaw.paragraphs)
      ? aboutRaw.paragraphs.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : [],
    highlights: Array.isArray(aboutRaw.highlights)
      ? aboutRaw.highlights
          .filter(
            (h): h is { label: string; value: string } =>
              Boolean(h) &&
              typeof h === 'object' &&
              typeof (h as Record<string, unknown>).label === 'string' &&
              typeof (h as Record<string, unknown>).value === 'string'
          )
          .slice(0, 6)
      : [],
    portrait: aboutRaw.portrait ? normalizeMedia(aboutRaw.portrait, 0) ?? undefined : undefined,
  };

  const colophonRaw = (input.colophon && typeof input.colophon === 'object'
    ? input.colophon
    : {}) as Record<string, unknown>;
  const urlString = typeof input.url === 'string' ? input.url.trim() : '';

  const colophon: ColophonSection = {
    email: typeof colophonRaw.email === 'string' ? colophonRaw.email.trim() : '',
    website:
      typeof colophonRaw.website === 'string' && colophonRaw.website.trim()
        ? colophonRaw.website.trim()
        : urlString,
    location: typeof colophonRaw.location === 'string' ? colophonRaw.location.trim() : '',
    socials: Array.isArray(colophonRaw.socials)
      ? colophonRaw.socials
          .filter(
            (s): s is { label: string; value: string } =>
              Boolean(s) &&
              typeof s === 'object' &&
              typeof (s as Record<string, unknown>).label === 'string' &&
              typeof (s as Record<string, unknown>).value === 'string'
          )
          .slice(0, 6)
      : [],
    note:
      typeof colophonRaw.note === 'string' && colophonRaw.note.trim()
        ? colophonRaw.note.trim()
        : '本出版物由线上作品集原貌装帧生成。扫描二维码可浏览动态影像与交互原件。',
  };

  const coverImage = input.coverImage ? normalizeMedia(input.coverImage, 0) ?? undefined : undefined;

  return {
    schemaVersion: '1.0',
    capturedAt:
      typeof input.capturedAt === 'string' ? input.capturedAt : new Date().toISOString(),
    url: urlString,
    pageType:
      input.pageType === 'home' ||
      input.pageType === 'about' ||
      input.pageType === 'project' ||
      input.pageType === 'mixed'
        ? input.pageType
        : 'mixed',
    siteTitle:
      typeof input.siteTitle === 'string' && input.siteTitle.trim()
        ? input.siteTitle.trim()
        : 'Selected Works',
    siteSubtitle:
      typeof input.siteSubtitle === 'string' ? input.siteSubtitle.trim() : 'Portfolio Archive',
    authorName:
      typeof input.authorName === 'string' && input.authorName.trim()
        ? input.authorName.trim()
        : typeof input.siteTitle === 'string' && input.siteTitle.trim()
          ? input.siteTitle.trim()
          : 'Creator',
    authorRole: typeof input.authorRole === 'string' ? input.authorRole.trim() : undefined,
    designDNA,
    coverImage: coverImage ?? projects[0]?.media[0],
    about,
    chapters,
    projects,
    colophon,
  };
}

export function appendSnapshotToBook(current: BookDocument, incoming: SiteSnapshot): BookDocument {
  const nextSnapshot: SiteSnapshot = {
    ...current.snapshot,
    chapters: [...current.snapshot.chapters],
    projects: [...current.snapshot.projects],
    about: {
      ...current.snapshot.about,
      paragraphs: [...current.snapshot.about.paragraphs],
      highlights: [...current.snapshot.about.highlights],
    },
    colophon: {
      ...current.snapshot.colophon,
      socials: [...current.snapshot.colophon.socials],
    },
  };

  // Merge About info if incoming snapshot looks like an About page or fills missing About paragraphs
  const looksLikeAbout =
    incoming.pageType === 'about' ||
    (incoming.about.paragraphs.length > 0 && nextSnapshot.about.paragraphs.length === 0);
  if (looksLikeAbout && incoming.about.paragraphs.length > 0) {
    if (nextSnapshot.about.paragraphs.length === 0) {
      nextSnapshot.about.heading = incoming.about.heading || nextSnapshot.about.heading;
      nextSnapshot.about.subheading = incoming.about.subheading || nextSnapshot.about.subheading;
      nextSnapshot.about.paragraphs = incoming.about.paragraphs;
    } else {
      const existingSet = new Set(nextSnapshot.about.paragraphs);
      for (const para of incoming.about.paragraphs) {
        if (!existingSet.has(para)) {
          nextSnapshot.about.paragraphs.push(para);
        }
      }
    }
    if (!nextSnapshot.about.portrait && incoming.about.portrait) {
      nextSnapshot.about.portrait = incoming.about.portrait;
    }
    if (incoming.about.highlights.length > 0 && nextSnapshot.about.highlights.length === 0) {
      nextSnapshot.about.highlights = incoming.about.highlights;
    }
  }

  // Merge Colophon contact details if missing
  if (!nextSnapshot.colophon.email && incoming.colophon.email) {
    nextSnapshot.colophon.email = incoming.colophon.email;
  }
  if (!nextSnapshot.colophon.website && incoming.colophon.website) {
    nextSnapshot.colophon.website = incoming.colophon.website;
  }

  // Append incoming projects into either matching chapter or a new appended chapter
  if (incoming.projects.length > 0) {
    let targetChapterId = nextSnapshot.chapters[nextSnapshot.chapters.length - 1]?.id;
    if (!targetChapterId) {
      const ch: Chapter = {
        id: createId('ch'),
        titleZh: '追加收录作品',
        titleEn: 'Appended Archive',
        statement: `来自 ${incoming.url || '子页面'} 的补充作品档案。`,
        visible: true,
      };
      nextSnapshot.chapters.push(ch);
      targetChapterId = ch.id;
    }

    const existingTitles = new Set(
      nextSnapshot.projects.map((p) => `${p.title.toLowerCase()}::${p.sourceUrl || ''}`)
    );

    const newProjects: ProjectItem[] = [];
    for (const p of incoming.projects) {
      const key = `${p.title.toLowerCase()}::${p.sourceUrl || ''}`;
      if (existingTitles.has(key)) continue;
      newProjects.push({
        ...p,
        id: createId('proj'),
        chapterId: targetChapterId,
        media: p.media.map((m) => ({ ...m, id: createId('media') })),
      });
    }
    nextSnapshot.projects.push(...newProjects);
  }

  return {
    ...current,
    snapshot: nextSnapshot,
  };
}
