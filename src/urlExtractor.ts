import {
  MediaItem,
  OriginalLayoutHint,
  ProjectItem,
  SectionStyle,
  SiteSnapshot,
  createId,
  normalizeIncomingSnapshot,
} from './types';

export interface DiscoveredSubpage {
  url: string;
  label: string;
}

export interface UrlExtractionResult {
  snapshot: SiteSnapshot;
  discoveredLinks: DiscoveredSubpage[];
  isLikelyClientSpa: boolean;
  fetchMethod: 'server-proxy' | 'direct-cors' | 'public-proxy';
}

interface FetchTextResult {
  finalUrl: string;
  body: string;
  method: 'server-proxy' | 'direct-cors' | 'public-proxy';
}

const TAILWIND_COLORS: Record<string, string> = {
  white: '#FFFFFF',
  black: '#000000',
  'slate-50': '#F8FAFC',
  'slate-100': '#F1F5F9',
  'slate-200': '#E2E8F0',
  'slate-800': '#1E293B',
  'slate-900': '#0F172A',
  'slate-950': '#020617',
  'gray-50': '#F9FAFB',
  'gray-100': '#F3F4F6',
  'gray-800': '#1F2937',
  'gray-900': '#111827',
  'gray-950': '#030712',
  'zinc-50': '#FAFAFA',
  'zinc-100': '#F4F4F5',
  'zinc-800': '#27272A',
  'zinc-900': '#18181B',
  'zinc-950': '#09090B',
  'neutral-50': '#FAFAFA',
  'neutral-100': '#F5F5F5',
  'neutral-800': '#262626',
  'neutral-900': '#171717',
  'neutral-950': '#0A0A0A',
  'stone-50': '#FAFAF9',
  'stone-100': '#F5F5F4',
  'stone-800': '#292524',
  'stone-900': '#1C1917',
  'stone-950': '#0C0A09',
};

const TAILWIND_RADIUS: Record<string, number> = {
  'rounded-none': 0,
  'rounded-xs': 2,
  'rounded-sm': 4,
  rounded: 6,
  'rounded-md': 6,
  'rounded-lg': 8,
  'rounded-xl': 12,
  'rounded-2xl': 16,
  'rounded-3xl': 24,
};

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('请输入网页链接');
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

async function fetchTextWaterfall(targetUrl: string): Promise<FetchTextResult> {
  // 1. Server-side proxy route (works in AI Studio / Node server mode with zero CORS issues)
  try {
    const apiRes = await fetch(`/api/fetch-site?url=${encodeURIComponent(targetUrl)}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = (apiRes.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      const payload = (await apiRes.json()) as {
        finalUrl?: string;
        body?: string;
        error?: string;
      };
      if (apiRes.ok && typeof payload.body === 'string') {
        return {
          finalUrl: payload.finalUrl || targetUrl,
          body: payload.body,
          method: 'server-proxy',
        };
      }
      if (payload.error) {
        throw new Error(payload.error);
      }
    }
  } catch (err) {
    // If server returned an explicit validation/status error, propagate unless it's just missing /api on static hosting
    if (
      err instanceof Error &&
      /不允许|状态码|超时|无效|上限|解析/.test(err.message)
    ) {
      throw err;
    }
  }

  // 2. Direct browser fetch (works natively for GitHub Pages *.github.io & CORS-open static sites!)
  try {
    const directRes = await fetch(targetUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
    });
    if (directRes.ok) {
      const body = await directRes.text();
      return {
        finalUrl: directRes.url || targetUrl,
        body,
        method: 'direct-cors',
      };
    }
  } catch {
    // Blocked by CORS on static host; continue to public read-only proxy
  }

  // 3. Public read-only CORS proxy fallback (so GitHub Pages deployment can still read non-CORS sites)
  const proxies = [
    (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
    (u: string) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  ];

  for (const buildProxy of proxies) {
    try {
      const res = await fetch(buildProxy(targetUrl), { mode: 'cors', credentials: 'omit' });
      if (res.ok) {
        const body = await res.text();
        if (body && body.length > 40) {
          return { finalUrl: targetUrl, body, method: 'public-proxy' };
        }
      }
    } catch {
      // try next fallback
    }
  }

  throw new Error('未能直接读取该网址内容，请检查链接是否可公开访问，或使用下方「动态页面备用抓取」。');
}

function cleanText(str?: string | null): string {
  return (str || '').replace(/\s+/g, ' ').trim();
}

function resolveAbsUrl(raw: string | null | undefined, baseUrl: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:image/svg') || trimmed.startsWith('#')) return '';
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return '';
  }
}

function parseColorToHex(raw?: string): string | null {
  if (!raw) return null;
  const val = raw.trim().replace(/!important/i, '').trim();
  if (!val || val === 'transparent' || val === 'inherit' || val === 'initial' || val === 'none') {
    return null;
  }
  const hex6 = val.match(/^#([0-9a-f]{6})$/i);
  if (hex6) return `#${hex6[1].toUpperCase()}`;
  const hex3 = val.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const [r, g, b] = hex3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgb = val.match(/^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (rgb) {
    if (rgb[4] !== undefined) {
      const alpha = rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
      if (alpha < 0.15) return null;
    }
    return (
      '#' +
      [+rgb[1], +rgb[2], +rgb[3]]
        .map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  }
  const lower = val.toLowerCase();
  if (lower === 'white') return '#FFFFFF';
  if (lower === 'black') return '#000000';
  return null;
}

function hexLuminance(hex: string): number {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return 0.9;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function hexSaturation(hex: string): number {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return 0;
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

interface ParsedCssRule {
  selector: string;
  decls: Record<string, string>;
}

function parseCssText(cssText: string): {
  vars: Record<string, string>;
  rules: ParsedCssRule[];
  fontImports: string[];
} {
  const vars: Record<string, string> = {};
  const rules: ParsedCssRule[] = [];
  const fontImports: string[] = [];

  // Extract @import font URLs before stripping comments
  const importRegex = /@import\s+(?:url\()?["']?(https:\/\/[^"')]+)["']?\)?[^;]*;/gi;
  let impMatch: RegExpExecArray | null;
  while ((impMatch = importRegex.exec(cssText)) !== null) {
    if (/font/i.test(impMatch[1])) {
      fontImports.push(impMatch[1]);
    }
  }

  const stripped = cssText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@media[^{]*\{([\s\S]*?\}\s*)\}/g, '') // avoid mobile/print overrides polluting base tokens
    .replace(/@keyframes[^{]*\{[\s\S]*?\}\s*\}/g, '');

  const blockRegex = /([^{}@]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(stripped)) !== null) {
    const selector = match[1].trim();
    const body = match[2];
    const decls: Record<string, string> = {};
    for (const part of body.split(';')) {
      const colonIdx = part.indexOf(':');
      if (colonIdx <= 0) continue;
      const prop = part.slice(0, colonIdx).trim().toLowerCase();
      const val = part.slice(colonIdx + 1).trim();
      if (!prop || !val) continue;
      if (prop.startsWith('--')) {
        if (!vars[prop] || /:root|html|body/i.test(selector)) {
          vars[prop] = val;
        }
      } else {
        decls[prop] = val;
      }
    }
    if (Object.keys(decls).length > 0) {
      rules.push({ selector, decls });
    }
  }

  return { vars, rules, fontImports };
}

function resolveCssValue(val: string | undefined, vars: Record<string, string>, depth = 0): string {
  if (!val || depth > 4) return val || '';
  return val.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_m, varName, fallback) => {
    const found = vars[varName];
    if (found) return resolveCssValue(found, vars, depth + 1);
    return fallback ? resolveCssValue(fallback.trim(), vars, depth + 1) : '';
  });
}

function extractTailwindHints(classStr: string): {
  bg?: string;
  text?: string;
  radius?: number;
  textAlign?: 'left' | 'center';
  isGrid?: boolean;
  isSerif?: boolean;
} {
  const tokens = classStr.split(/\s+/).filter(Boolean);
  let bg: string | undefined;
  let text: string | undefined;
  let radius: number | undefined;
  let textAlign: 'left' | 'center' | undefined;
  let isGrid = false;
  let isSerif = false;

  for (const tok of tokens) {
    const clean = tok.replace(/^(sm:|md:|lg:|xl:)/, '');
    const bgArb = clean.match(/^bg-\[(#[0-9a-fA-F]{3,6})\]$/);
    if (bgArb) bg = parseColorToHex(bgArb[1]) || bg;
    const bgNamed = clean.match(/^bg-([a-z]+-\d{2,3}|white|black)$/);
    if (bgNamed && TAILWIND_COLORS[bgNamed[1]]) bg = TAILWIND_COLORS[bgNamed[1]];

    const txtArb = clean.match(/^text-\[(#[0-9a-fA-F]{3,6})\]$/);
    if (txtArb) text = parseColorToHex(txtArb[1]) || text;
    const txtNamed = clean.match(/^text-([a-z]+-\d{2,3}|white|black)$/);
    if (txtNamed && TAILWIND_COLORS[txtNamed[1]]) text = TAILWIND_COLORS[txtNamed[1]];

    if (TAILWIND_RADIUS[clean] !== undefined) radius = TAILWIND_RADIUS[clean];
    const rArb = clean.match(/^rounded-\[(\d+)px\]$/);
    if (rArb) radius = Number(rArb[1]);

    if (clean === 'text-center') textAlign = 'center';
    if (clean === 'grid-cols-2' || clean === 'grid-cols-3' || clean === 'md:grid-cols-2') {
      isGrid = true;
    }
    if (clean === 'font-serif') isSerif = true;
  }

  return { bg, text, radius, textAlign, isGrid, isSerif };
}

function parseInlineStyle(styleAttr: string | null): Record<string, string> {
  const decls: Record<string, string> = {};
  if (!styleAttr) return decls;
  for (const part of styleAttr.split(';')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    decls[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
  }
  return decls;
}

function parsePx(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const px = raw.match(/([\d.]+)px/i);
  if (px) return Math.round(parseFloat(px[1]));
  const rem = raw.match(/([\d.]+)rem/i);
  if (rem) return Math.round(parseFloat(rem[1]) * 16);
  return undefined;
}

async function probeImageDimensions(mediaItems: MediaItem[]): Promise<void> {
  const candidates = mediaItems.filter((m) => m.type === 'image' && m.src).slice(0, 18);
  await Promise.all(
    candidates.map(
      (item) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.referrerPolicy = 'no-referrer';
          const timer = setTimeout(() => resolve(), 2600);
          img.onload = () => {
            clearTimeout(timer);
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              item.naturalWidth = img.naturalWidth;
              item.naturalHeight = img.naturalHeight;
              item.aspectRatio = Number((img.naturalWidth / img.naturalHeight).toFixed(3));
            }
            resolve();
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          img.src = item.src;
        })
    )
  );
}

export async function extractSiteFromUrl(
  rawInputUrl: string,
  onProgress?: (step: string) => void
): Promise<UrlExtractionResult> {
  const normalizedUrl = normalizeInputUrl(rawInputUrl);
  onProgress?.('正在读取目标网页 HTML…');
  const htmlFetch = await fetchTextWaterfall(normalizedUrl);
  const baseUrl = htmlFetch.finalUrl || normalizedUrl;

  // Inert DOM parsing (never executes scripts)
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlFetch.body, 'text/html');

  // Collect webfont stylesheet links & local/external CSS stylesheets
  const fontStylesheets: string[] = [];
  const cssUrlsToFetch: string[] = [];

  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
    const abs = resolveAbsUrl(link.getAttribute('href'), baseUrl);
    if (!abs) return;
    if (/fonts\.googleapis\.com|use\.typekit\.net|fonts\.bunny\.net|fonts\.cdnfonts\.com/i.test(abs)) {
      if (abs.startsWith('https://') && !fontStylesheets.includes(abs)) {
        fontStylesheets.push(abs);
      }
    } else if (cssUrlsToFetch.length < 4) {
      cssUrlsToFetch.push(abs);
    }
  });

  // Collect inline <style> + fetch external stylesheets to copy exact colors, fonts & radii
  let combinedCss = Array.from(doc.querySelectorAll('style'))
    .map((s) => s.textContent || '')
    .join('\n');

  if (cssUrlsToFetch.length > 0) {
    onProgress?.(`正在读取原站样式表 (${cssUrlsToFetch.length} 份) 以复制色彩与排版规则…`);
    const fetchedSheets = await Promise.all(
      cssUrlsToFetch.map(async (cssUrl) => {
        try {
          const r = await fetchTextWaterfall(cssUrl);
          return r.body;
        } catch {
          return '';
        }
      })
    );
    combinedCss += '\n' + fetchedSheets.join('\n');
  }

  onProgress?.('正在解析原站设计基因、排版规则与作品内容…');
  const { vars, rules, fontImports } = parseCssText(combinedCss);
  for (const imp of fontImports) {
    if (imp.startsWith('https://') && !fontStylesheets.includes(imp)) {
      fontStylesheets.push(imp);
    }
  }

  const findRuleProp = (selectorRegex: RegExp, prop: string): string | undefined => {
    let found: string | undefined;
    for (const r of rules) {
      const parts = r.selector.split(',').map((s) => s.trim());
      if (parts.some((p) => selectorRegex.test(p)) && r.decls[prop]) {
        found = resolveCssValue(r.decls[prop], vars);
      }
    }
    return found;
  };

  // Extract Design DNA directly from CSS rules, CSS vars, inline styles & Tailwind classes
  const htmlEl = doc.documentElement;
  const bodyEl = doc.body;
  const bodyInline = parseInlineStyle(bodyEl?.getAttribute('style'));
  const htmlInline = parseInlineStyle(htmlEl?.getAttribute('style'));
  const bodyTw = extractTailwindHints(
    `${htmlEl?.getAttribute('class') || ''} ${bodyEl?.getAttribute('class') || ''}`
  );

  const cssBg =
    parseColorToHex(resolveCssValue(bodyInline['background-color'] || bodyInline['background'], vars)) ||
    parseColorToHex(resolveCssValue(htmlInline['background-color'] || htmlInline['background'], vars)) ||
    parseColorToHex(findRuleProp(/^(body|html|:root)$/i, 'background-color')) ||
    parseColorToHex(findRuleProp(/^(body|html|:root)$/i, 'background')) ||
    bodyTw.bg ||
    parseColorToHex(vars['--bg'] || vars['--background'] || vars['--bg-color'] || vars['--color-bg']) ||
    '#FFFFFF';

  const isDark = hexLuminance(cssBg) < 0.45;

  const cssText =
    parseColorToHex(resolveCssValue(bodyInline['color'], vars)) ||
    parseColorToHex(findRuleProp(/^(body|html|:root)$/i, 'color')) ||
    bodyTw.text ||
    parseColorToHex(vars['--text'] || vars['--fg'] || vars['--foreground'] || vars['--color-text']) ||
    (isDark ? '#F2F2F0' : '#181817');

  const cssSurface =
    parseColorToHex(findRuleProp(/^(article|\.card|\.project|\.work|figure)/i, 'background-color')) ||
    parseColorToHex(vars['--surface'] || vars['--card'] || vars['--card-bg']) ||
    (isDark ? '#1A1A1D' : '#FFFFFF');

  const cssBorder =
    findRuleProp(/^(article|\.card|\.project|hr|section)/i, 'border-color') ||
    (isDark ? 'rgba(242,242,240,0.14)' : 'rgba(24,24,23,0.12)');

  const cssCardShadow =
    findRuleProp(/^(article|\.card|\.project|\.work)/i, 'box-shadow') || 'none';

  // Accent color from CSS variables, links, buttons
  const accentCandidates = [
    vars['--accent'],
    vars['--primary'],
    vars['--color-accent'],
    vars['--color-primary'],
    findRuleProp(/^a(:hover)?$/i, 'color'),
    findRuleProp(/^(button|\.btn|\.accent|\.primary)/i, 'background-color'),
    findRuleProp(/^(button|\.btn|\.accent|\.primary)/i, 'color'),
  ];
  let accentColor = cssText;
  for (const cand of accentCandidates) {
    const hex = parseColorToHex(resolveCssValue(cand, vars));
    if (hex && hex !== cssBg && hexSaturation(hex) > 0.22) {
      accentColor = hex;
      break;
    }
  }

  const bodyFontFamily =
    resolveCssValue(bodyInline['font-family'], vars) ||
    findRuleProp(/^(body|html|:root)$/i, 'font-family') ||
    (bodyTw.isSerif
      ? '"Noto Serif SC", Georgia, serif'
      : '"Noto Sans SC", "Plus Jakarta Sans", sans-serif');

  const headingFontFamily =
    findRuleProp(/^(h1|h2|\.title|\.heading)$/i, 'font-family') || bodyFontFamily;

  const headingSizePx = parsePx(findRuleProp(/^h1$/i, 'font-size')) || 36;
  const headingWeight = findRuleProp(/^(h1|h2)$/i, 'font-weight') || '600';
  const rawHeadingLH = parseFloat(findRuleProp(/^(h1|h2)$/i, 'line-height') || '');
  const headingLineHeight =
    Number.isFinite(rawHeadingLH) && rawHeadingLH >= 1 && rawHeadingLH <= 2.2 ? rawHeadingLH : 1.2;
  const headingLetterSpacing = findRuleProp(/^(h1|h2)$/i, 'letter-spacing') || '-0.02em';

  const bodySizePx = parsePx(findRuleProp(/^(body|p)$/i, 'font-size')) || 14;
  const bodyWeight = findRuleProp(/^(body|p)$/i, 'font-weight') || '400';
  const rawBodyLH = parseFloat(findRuleProp(/^(body|p)$/i, 'line-height') || '');
  const bodyLineHeight =
    Number.isFinite(rawBodyLH) && rawBodyLH >= 1.2 && rawBodyLH <= 2.3 ? rawBodyLH : 1.75;

  const h1El = doc.querySelector('h1');
  const h1Tw = extractTailwindHints(h1El?.getAttribute('class') || '');
  const textAlign =
    h1Tw.textAlign ||
    (findRuleProp(/^(h1|\.hero)$/i, 'text-align') === 'center' ? 'center' : 'left');

  // Border radius from cards / images / Tailwind classes
  let borderRadius =
    parsePx(findRuleProp(/^(article|\.card|\.project|\.work|img|figure)/i, 'border-radius')) ??
    parsePx(vars['--radius']) ??
    0;
  if (borderRadius === 0) {
    const sampleMediaEl = doc.querySelector('article, figure, img, [class*="card"], [class*="project"]');
    const twR = extractTailwindHints(sampleMediaEl?.getAttribute('class') || '').radius;
    if (twR !== undefined) borderRadius = twR;
  }

  // Strip nav/header/script/style UI chrome cleanly on a cloned working body (PDF-necessary cleanup)
  const printAdjustments: string[] = [];
  let removedNavCount = 0;
  doc.querySelectorAll('script, style, noscript, template, iframe').forEach((el) => el.remove());
  doc.querySelectorAll('nav, [class*="navbar"], [class*="floating"], [class*="back-to-top"], [class*="cookie"]').forEach((el) => {
    removedNavCount++;
    el.remove();
  });
  if (removedNavCount > 0) {
    printAdjustments.push(`已剔除 ${removedNavCount} 个不适合 PDF 阅读的导航栏或悬浮按钮`);
  }
  if (fontStylesheets.length > 0) {
    printAdjustments.push(`已自动加载原站 ${fontStylesheets.length} 份 Web 字体样式表`);
  }
  printAdjustments.push('已启用防图版跨页腰斩（break-inside: avoid）与竖图自动成对并置');

  // Extract discovered internal sub-page links for easy multi-page appending
  const baseOrigin = new URL(baseUrl).origin;
  const discoveredLinks: DiscoveredSubpage[] = [];
  const seenLinks = new Set<string>([baseUrl.replace(/\/$/, '')]);
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = resolveAbsUrl(a.getAttribute('href'), baseUrl);
    if (!href) return;
    try {
      const u = new URL(href);
      const cleanHref = `${u.origin}${u.pathname}`.replace(/\/$/, '');
      if (
        u.origin === baseOrigin &&
        !seenLinks.has(cleanHref) &&
        !/\.(png|jpe?g|webp|gif|svg|pdf|zip|mp4|css|js)$/i.test(u.pathname) &&
        u.pathname.length > 1
      ) {
        seenLinks.add(cleanHref);
        const label = cleanText(a.textContent) || u.pathname.replace(/^\//, '');
        if (label && label.length <= 40 && discoveredLinks.length < 10) {
          discoveredLinks.push({ url: href, label });
        }
      }
    } catch {
      // ignore invalid URL
    }
  });

  // Extract contact & social links
  const mailto =
    doc
      .querySelector('a[href^="mailto:"]')
      ?.getAttribute('href')
      ?.replace(/^mailto:/i, '')
      .split('?')[0] || '';
  const socials: Array<{ label: string; value: string }> = [];
  const socialDomains: Array<[string, string]> = [
    ['github.com', 'GitHub'],
    ['instagram.com', 'Instagram'],
    ['behance.net', 'Behance'],
    ['dribbble.com', 'Dribbble'],
    ['linkedin.com', 'LinkedIn'],
    ['x.com', 'X / Twitter'],
    ['twitter.com', 'Twitter'],
    ['vimeo.com', 'Vimeo'],
    ['xiaohongshu.com', '小红书'],
  ];
  const seenSoc = new Set<string>();
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    for (const [domain, label] of socialDomains) {
      if (href.toLowerCase().includes(domain) && !seenSoc.has(label)) {
        seenSoc.add(label);
        socials.push({
          label,
          value: href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
        });
      }
    }
  });

  // Extract per-block original styles
  const extractBlockStyle = (el: Element): SectionStyle => {
    const inline = parseInlineStyle(el.getAttribute('style'));
    const cls = el.getAttribute('class') || '';
    const tw = extractTailwindHints(cls);
    const id = el.getAttribute('id');

    const idBg = id
      ? parseColorToHex(findRuleProp(new RegExp(`^#${id}$`, 'i'), 'background-color')) ||
        parseColorToHex(findRuleProp(new RegExp(`^#${id}$`, 'i'), 'background'))
      : null;

    const secBg =
      parseColorToHex(resolveCssValue(inline['background-color'] || inline['background'], vars)) ||
      idBg ||
      tw.bg ||
      cssBg;
    const secDark = hexLuminance(secBg) < 0.45;
    const secText =
      parseColorToHex(resolveCssValue(inline['color'], vars)) ||
      tw.text ||
      (secBg === cssBg ? cssText : secDark ? '#F2F2F0' : '#181817');

    let originalLayoutHint: OriginalLayoutHint = 'split-media-right';
    if (tw.isGrid || el.querySelectorAll('img').length >= 3) {
      originalLayoutHint = 'grid';
    }

    return {
      bgColor: secBg,
      surfaceColor: secBg === cssBg ? cssSurface : secBg,
      textColor: secText,
      mutedColor: secDark ? 'rgba(242,242,240,0.65)' : 'rgba(24,24,23,0.62)',
      accentColor,
      borderColor: secDark ? 'rgba(242,242,240,0.14)' : 'rgba(24,24,23,0.12)',
      borderRadius: parsePx(inline['border-radius']) ?? tw.radius ?? borderRadius,
      textAlign: tw.textAlign || textAlign,
      fontFamily: resolveCssValue(inline['font-family'], vars) || headingFontFamily,
      cardShadow: inline['box-shadow'] || cssCardShadow,
      originalLayoutHint,
    };
  };

  // Extract media from a container
  const seenMedia = new Set<string>();
  const allExtractedMedia: MediaItem[] = [];
  let videoCount = 0;

  const extractMediaFromBlock = (root: Element): MediaItem[] => {
    const list: MediaItem[] = [];
    root.querySelectorAll('img, video').forEach((el) => {
      const fig = el.closest('figure');
      const caption = fig ? cleanText(fig.querySelector('figcaption')?.textContent) : '';
      const parentLink = resolveAbsUrl(el.closest('a')?.getAttribute('href'), baseUrl);
      const twR = extractTailwindHints(el.getAttribute('class') || '').radius;
      const inlineR = parsePx(parseInlineStyle(el.getAttribute('style'))['border-radius']);

      if (el.tagName === 'IMG') {
        const rawSrc =
          el.getAttribute('src') ||
          el.getAttribute('data-src') ||
          el.getAttribute('data-lazy-src') ||
          (el.getAttribute('srcset') || '').split(',')[0]?.trim().split(/\s+/)[0];
        const abs = resolveAbsUrl(rawSrc, baseUrl);
        if (!abs || seenMedia.has(abs)) return;
        const wAttr = Number(el.getAttribute('width') || 0);
        const hAttr = Number(el.getAttribute('height') || 0);
        if ((wAttr > 0 && wAttr < 48) || (hAttr > 0 && hAttr < 48)) return;
        seenMedia.add(abs);

        const item: MediaItem = {
          id: createId('img'),
          type: 'image',
          src: abs,
          alt: cleanText(el.getAttribute('alt')) || caption || '作品图版',
          caption: caption || undefined,
          aspectRatio: wAttr > 0 && hAttr > 0 ? Number((wAttr / hAttr).toFixed(3)) : 1.5,
          naturalWidth: wAttr || undefined,
          naturalHeight: hAttr || undefined,
          borderRadius: inlineR ?? twR ?? borderRadius,
          sourceUrl: parentLink || undefined,
        };
        list.push(item);
        allExtractedMedia.push(item);
      } else if (el.tagName === 'VIDEO') {
        const poster = resolveAbsUrl(el.getAttribute('poster'), baseUrl);
        const src = resolveAbsUrl(
          el.getAttribute('src') || el.querySelector('source')?.getAttribute('src'),
          baseUrl
        );
        const key = src || poster || createId('vid');
        if (seenMedia.has(key)) return;
        seenMedia.add(key);
        videoCount++;
        const item: MediaItem = {
          id: createId('vid'),
          type: 'video',
          src: src || baseUrl,
          posterSrc: poster || undefined,
          alt: caption || '动态影像定格帧',
          caption: caption || undefined,
          aspectRatio: 1.778,
          borderRadius: inlineR ?? twR ?? borderRadius,
          timestamp: 'MOTION STILL',
          sourceUrl: parentLink || baseUrl,
        };
        list.push(item);
        allExtractedMedia.push(item);
      }
    });
    return list;
  };

  // Site title & subtitle
  const metaDesc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const rawTitle = cleanText(doc.title.split(/[|\-—·]/)[0]);
  const siteTitle = cleanText(h1El?.textContent) || rawTitle || new URL(baseUrl).hostname;
  const leadP = h1El?.parentElement?.querySelector('p');
  const siteSubtitle = cleanText(leadP?.textContent) || cleanText(metaDesc) || cleanText(doc.title);

  const mainRoot = doc.querySelector('main') || doc.body;
  const about = {
    heading: '关于与理念',
    subheading: 'About',
    paragraphs: [] as string[],
    highlights: [] as Array<{ label: string; value: string }>,
    portrait: undefined as MediaItem | undefined,
    sectionStyle: undefined as SectionStyle | undefined,
  };
  const projects: ProjectItem[] = [];

  const candidates = Array.from(
    mainRoot.querySelectorAll(
      'article, section, [class*="project"], [class*="work"], [class*="case"], [class*="portfolio-item"]'
    )
  );
  const refinedBlocks = candidates.filter((el) => {
    const childMatches = candidates.filter((other) => other !== el && el.contains(other));
    return childMatches.length < 2;
  });

  const aboutRegex = /about|bio|profile|manifesto|studio|practice|关于|简介|理念|个人介绍|工作室/i;
  const yearRegex = /(19|20)\d{2}(?:\s*[-–—/]\s*(?:(?:19|20)?\d{2}|present|now|至今))?/i;

  for (const block of refinedBlocks) {
    const idAndCls = `${block.getAttribute('id') || ''} ${block.getAttribute('class') || ''}`.toLowerCase();
    const heading = block.querySelector('h1, h2, h3, h4');
    const headingText = cleanText(heading?.textContent);
    const paras = Array.from(block.querySelectorAll('p'))
      .map((p) => cleanText(p.textContent))
      .filter((t) => t.length >= 10);
    const media = extractMediaFromBlock(block);
    const sectionStyle = extractBlockStyle(block);

    if (aboutRegex.test(idAndCls) || aboutRegex.test(headingText)) {
      if (headingText) about.heading = headingText;
      paras.forEach((p) => {
        if (!about.paragraphs.includes(p)) about.paragraphs.push(p);
      });
      if (!about.portrait && media.length > 0 && media[0].type === 'image') {
        about.portrait = media[0];
      }
      about.sectionStyle = sectionStyle;
      continue;
    }

    if (media.length === 0 && paras.length === 0) continue;
    if (!headingText && media.length === 0) continue;

    const fullText = cleanText(block.textContent);
    const yearMatch = fullText.match(yearRegex);
    const linkEl = block.querySelector('a[href]');
    const tags = Array.from(
      block.querySelectorAll('li, [class*="tag"], [class*="badge"], [class*="category"], small')
    )
      .map((t) => cleanText(t.textContent))
      .filter((t) => t.length >= 2 && t.length <= 24 && t !== headingText)
      .slice(0, 4);

    if (media.length > 0) media[0].isHero = true;

    projects.push({
      id: createId('proj'),
      chapterId: 'ch-1',
      title: headingText || `作品 ${projects.length + 1}`,
      year: yearMatch ? yearMatch[0] : undefined,
      tags: Array.from(new Set(tags)),
      summary: paras[0] || '',
      paragraphs: paras.slice(1, 5),
      media,
      sourceUrl: resolveAbsUrl(linkEl?.getAttribute('href'), baseUrl) || baseUrl,
      visible: true,
      layoutMode: 'original-flow',
      sectionStyle,
    });
  }

  // Fallback for flat or single-project detail pages
  let pageType: 'home' | 'about' | 'project' | 'mixed' = 'mixed';
  if (projects.length === 0) {
    const fallbackMedia = extractMediaFromBlock(mainRoot);
    const fallbackParas = Array.from(mainRoot.querySelectorAll('p'))
      .map((p) => cleanText(p.textContent))
      .filter((t) => t.length >= 10);
    if (fallbackMedia.length > 0 || fallbackParas.length > 0) {
      if (fallbackMedia.length > 0) fallbackMedia[0].isHero = true;
      pageType = 'project';
      projects.push({
        id: createId('proj'),
        chapterId: 'ch-1',
        title: siteTitle,
        subtitle: siteSubtitle !== siteTitle ? siteSubtitle : undefined,
        tags: [],
        summary: fallbackParas[0] || siteSubtitle || '',
        paragraphs: fallbackParas.slice(1, 6),
        media: fallbackMedia,
        sourceUrl: baseUrl,
        visible: true,
        layoutMode: 'original-flow',
        sectionStyle: extractBlockStyle(mainRoot),
      });
    }
  } else if (projects.length === 1 && new URL(baseUrl).pathname.length > 2) {
    pageType = 'project';
  }

  if (videoCount > 0) {
    printAdjustments.push(`已将 ${videoCount} 处视频转为定格静帧并保留原站回链`);
  }

  // Detect empty client-side SPA shell (e.g., <div id="root"></div> with no pre-rendered DOM)
  const visibleBodyTextLen = cleanText(mainRoot.textContent).length;
  const isLikelyClientSpa =
    projects.length === 0 && allExtractedMedia.length === 0 && visibleBodyTextLen < 80;

  if (allExtractedMedia.length > 0) {
    onProgress?.(`正在测量 ${allExtractedMedia.length} 张原图真实比例…`);
    await probeImageDimensions(allExtractedMedia);
  }

  const snapshot = normalizeIncomingSnapshot({
    schemaVersion: '1.0',
    capturedAt: new Date().toISOString(),
    url: baseUrl,
    pageType,
    siteTitle,
    siteSubtitle,
    authorName: siteTitle,
    designDNA: {
      bgColor: cssBg,
      surfaceColor: cssSurface,
      textColor: cssText,
      mutedColor: isDark ? 'rgba(242,242,240,0.64)' : 'rgba(24,24,23,0.62)',
      accentColor,
      borderColor: cssBorder,
      fontFamily: headingFontFamily,
      bodyFontFamily,
      fontStylesheets,
      borderRadius,
      cardShadow: cssCardShadow,
      typography: {
        headingSizePx,
        headingWeight,
        headingLineHeight,
        headingLetterSpacing,
        bodySizePx,
        bodyWeight,
        bodyLineHeight,
        textAlign,
      },
      themeMode: isDark ? 'dark' : 'light',
    },
    coverStyle: h1El?.parentElement ? extractBlockStyle(h1El.parentElement) : undefined,
    coverImage: projects[0]?.media[0],
    about,
    chapters: [
      {
        id: 'ch-1',
        titleZh: '精选作品',
        titleEn: 'Selected Works',
        statement: '直接复制原网页色彩、字体与排版规则整理而成的作品章节。',
        visible: true,
      },
    ],
    projects,
    colophon: {
      email: mailto,
      website: baseUrl,
      location: '',
      socials,
      note: '本出版物完整沿用原网站色彩、字体与排版规则，仅针对纸质/PDF 分页与动态媒体做了必要适配。',
    },
    printAdjustments,
  });

  return {
    snapshot,
    discoveredLinks,
    isLikelyClientSpa,
    fetchMethod: htmlFetch.method,
  };
}
