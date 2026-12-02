/**
 * Generates a self-contained zero-dependency console capture script.
 * Copies the original website's exact colors, fonts, webfont stylesheets,
 * typography rules, per-section styles, and spatial layout hints,
 * while logging only PDF-compatibility micro-adjustments.
 */
export function buildConsoleCaptureScript(): string {
  return `(async function FolioWebToBookCapture() {
  const UI_ATTR = 'data-folio-capture-ui';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const cleanText = (str) => (str || '').replace(/\\s+/g, ' ').trim();
  const printAdjustments = [];

  document.querySelectorAll('[' + UI_ATTR + ']').forEach((el) => el.remove());

  const hud = document.createElement('div');
  hud.setAttribute(UI_ATTR, 'true');
  Object.assign(hud.style, {
    position: 'fixed',
    right: '20px',
    bottom: '20px',
    zIndex: '2147483647',
    background: '#181817',
    color: '#F5F4F0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif',
    fontSize: '13px',
    lineHeight: '1.5',
    padding: '14px 18px',
    borderRadius: '8px',
    boxShadow: '0 16px 40px rgba(0,0,0,0.32)',
    border: '1px solid rgba(255,255,255,0.12)',
    maxWidth: '340px',
  });
  hud.innerHTML = '<div style="font-weight:600;margin-bottom:4px;">FOLIO 正在原貌复制网页样式与内容…</div><div id="folio-hud-step" style="opacity:0.75;font-size:12px;">正在分段滚动触发懒加载与动效定格</div>';
  document.body.appendChild(hud);
  const setStep = (msg) => {
    const el = hud.querySelector('#folio-hud-step');
    if (el) el.textContent = msg;
  };

  // 1. Stepped smooth scroll to trigger lazy images & scroll-reveal final states
  const initialY = window.scrollY;
  const viewH = window.innerHeight || 800;
  let currentY = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
  await sleep(160);

  for (let i = 0; i < 30; i++) {
    const docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    if (currentY + viewH >= docH - 10) break;
    currentY = Math.min(currentY + Math.round(viewH * 0.72), docH);
    window.scrollTo({ top: currentY, behavior: 'smooth' });
    setStep('触发懒加载与滚动入场动效 (' + Math.min(100, Math.round(((currentY + viewH) / docH) * 100)) + '%)');
    await sleep(220);
  }
  window.scrollTo({ top: initialY, behavior: 'instant' });
  await sleep(220);

  // Wait for webfonts and images
  setStep('正在等待原站字体与高清图片就绪…');
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, sleep(2400)]);
    }
  } catch (_) {}

  const allImgs = Array.from(document.querySelectorAll('img')).filter((img) => !img.closest('[' + UI_ATTR + ']'));
  await Promise.race([
    Promise.all(
      allImgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener('load', res, { once: true });
          img.addEventListener('error', res, { once: true });
          setTimeout(res, 1200);
        });
      })
    ),
    sleep(2800),
  ]);

  // Helpers
  const parseRgba = (str) => {
    const m = (str || '').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const rgbToHex = ({ r, g, b }) =>
    '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const luminance = ({ r, g, b }) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const saturation = ({ r, g, b }) => {
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    return max === 0 ? 0 : (max - min) / max;
  };

  let fixedChromeCount = 0;
  const countedChrome = new Set();
  const isUiChrome = (el) => {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest('[' + UI_ATTR + ']')) return true;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'template', 'nav'].includes(tag)) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    if (cs.position === 'fixed' || cs.position === 'sticky') {
      if (!countedChrome.has(el)) {
        countedChrome.add(el);
        fixedChromeCount++;
      }
      return true;
    }
    const cls = (typeof el.className === 'string' ? el.className : '').toLowerCase();
    if (/cookie|toast|modal|drawer|back-to-top|floating-btn|navbar/.test(cls)) return true;
    return false;
  };

  const resolveOpaqueBg = (el) => {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const parsed = parseRgba(getComputedStyle(cur).backgroundColor);
      if (parsed && parsed.a > 0.15) return parsed;
      cur = cur.parentElement;
    }
    return null;
  };

  // 2. Copy Original Design DNA, Webfonts & Typography Rules Verbatim
  setStep('正在精确提取原站颜色、字体与排版规则…');
  const bgRgb = resolveOpaqueBg(document.body) || resolveOpaqueBg(document.documentElement) || { r: 255, g: 255, b: 255, a: 1 };
  const themeMode = luminance(bgRgb) < 0.45 ? 'dark' : 'light';
  const bgColor = rgbToHex(bgRgb);

  const bodyCs = getComputedStyle(document.body);
  const textRgb = parseRgba(bodyCs.color) || (themeMode === 'dark' ? { r: 242, g: 242, b: 242, a: 1 } : { r: 22, g: 22, b: 22, a: 1 });
  const textColor = rgbToHex(textRgb);

  const headingEl = Array.from(document.querySelectorAll('h1, h2')).find((h) => !isUiChrome(h));
  const headingCs = headingEl ? getComputedStyle(headingEl) : bodyCs;
  const sampleP = Array.from(document.querySelectorAll('main p, article p, section p, p')).find((p) => !isUiChrome(p) && cleanText(p.textContent).length > 20);
  const pCs = sampleP ? getComputedStyle(sampleP) : bodyCs;

  const fontFamily = headingCs.fontFamily;
  const bodyFontFamily = pCs.fontFamily || bodyCs.fontFamily;

  const headingSizePx = Math.round(parseFloat(headingCs.fontSize) || 36);
  const headingLHVal = parseFloat(headingCs.lineHeight);
  const headingLineHeight = Number.isFinite(headingLHVal) && headingSizePx > 0 ? Number((headingLHVal / headingSizePx).toFixed(2)) : 1.2;
  const bodySizePx = Math.round(parseFloat(pCs.fontSize) || 15);
  const bodyLHVal = parseFloat(pCs.lineHeight);
  const bodyLineHeight = Number.isFinite(bodyLHVal) && bodySizePx > 0 ? Number((bodyLHVal / bodySizePx).toFixed(2)) : 1.72;
  const textAlign = headingCs.textAlign === 'center' ? 'center' : 'left';

  // Capture external webfont stylesheets so FOLIO loads the exact original fonts
  const fontStylesheets = [];
  document.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
    const href = link.href || '';
    if (/fonts\\.googleapis\\.com|use\\.typekit\\.net|fonts\\.bunny\\.net|fonts\\.cdnfonts\\.com|font/i.test(href) && href.startsWith('https://')) {
      if (!fontStylesheets.includes(href)) fontStylesheets.push(href);
    }
  });

  // Extract muted text color & hairline border color from real elements
  let mutedColor = themeMode === 'dark' ? 'rgba(242,242,242,0.62)' : 'rgba(22,22,22,0.60)';
  let borderColor = themeMode === 'dark' ? 'rgba(242,242,242,0.14)' : 'rgba(22,22,22,0.12)';
  const mutedCandidate = document.querySelector('figcaption, small, time, [class*="muted"], [class*="sub"], [class*="meta"]');
  if (mutedCandidate && !isUiChrome(mutedCandidate)) {
    const mc = parseRgba(getComputedStyle(mutedCandidate).color);
    if (mc && mc.a > 0.25 && rgbToHex(mc) !== bgColor) mutedColor = getComputedStyle(mutedCandidate).color;
  }

  // Extract accent color directly from links, active buttons, highlights
  const accentCandidates = new Map();
  document.querySelectorAll('a, button, [class*="accent"], [class*="primary"], h1 span, h2 span').forEach((el) => {
    if (isUiChrome(el)) return;
    const cs = getComputedStyle(el);
    for (const prop of [cs.color, cs.backgroundColor, cs.borderColor]) {
      const c = parseRgba(prop);
      if (!c || c.a < 0.4) continue;
      if (saturation(c) > 0.24 && luminance(c) > 0.1 && luminance(c) < 0.9) {
        const hex = rgbToHex(c);
        accentCandidates.set(hex, (accentCandidates.get(hex) || 0) + 1);
      }
    }
  });
  let accentColor = textColor;
  let topAccentCount = 0;
  accentCandidates.forEach((count, hex) => {
    if (count > topAccentCount) {
      topAccentCount = count;
      accentColor = hex;
    }
  });

  // Extract card radius, surface color, border & shadow directly
  const radiusFreq = new Map();
  let surfaceColor = bgColor;
  let cardShadow = 'none';
  document.querySelectorAll('article, figure, img, video, [class*="card"], [class*="project"], [class*="work"]').forEach((el) => {
    if (isUiChrome(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 80) return;
    const cs = getComputedStyle(el);
    const rVal = Math.round(parseFloat(cs.borderTopLeftRadius) || 0);
    if (rVal >= 0 && rVal <= 40) radiusFreq.set(rVal, (radiusFreq.get(rVal) || 0) + 1);
    const bg = parseRgba(cs.backgroundColor);
    if (bg && bg.a > 0.35 && rgbToHex(bg) !== bgColor) surfaceColor = rgbToHex(bg);
    if (cs.boxShadow && cs.boxShadow !== 'none' && cardShadow === 'none') cardShadow = cs.boxShadow;
    const bc = parseRgba(cs.borderTopColor);
    if (bc && bc.a > 0.08 && parseFloat(cs.borderTopWidth) > 0) borderColor = cs.borderTopColor;
  });
  let borderRadius = 0;
  let topRadiusCount = 0;
  radiusFreq.forEach((count, val) => {
    if (count > topRadiusCount) {
      topRadiusCount = count;
      borderRadius = val;
    }
  });

  // Per-section faithful style & layout geometry extractor
  const extractSectionStyle = (block, mediaElements) => {
    const cs = getComputedStyle(block);
    const secBgRgb = resolveOpaqueBg(block);
    const secBg = secBgRgb ? rgbToHex(secBgRgb) : bgColor;
    const secDark = secBgRgb ? luminance(secBgRgb) < 0.45 : themeMode === 'dark';
    const secTextRgb = parseRgba(cs.color);
    const secText = secTextRgb ? rgbToHex(secTextRgb) : (secDark ? '#F2F2F2' : '#161616');
    const secHeading = block.querySelector('h1, h2, h3, h4');
    const secHCs = secHeading ? getComputedStyle(secHeading) : cs;
    const secR = Math.round(parseFloat(cs.borderTopLeftRadius) || borderRadius);

    // Infer original horizontal vs stacked layout from real DOM geometry
    let originalLayoutHint = 'stacked';
    if (mediaElements.length >= 2) {
      const r0 = mediaElements[0].getBoundingClientRect();
      const r1 = mediaElements[1].getBoundingClientRect();
      if (Math.abs(r0.top - r1.top) < Math.min(r0.height, r1.height) * 0.55) {
        originalLayoutHint = 'grid';
      }
    }
    if (originalLayoutHint === 'stacked' && secHeading && mediaElements.length >= 1) {
      const hRect = secHeading.getBoundingClientRect();
      const mRect = mediaElements[0].getBoundingClientRect();
      const verticallyOverlaps = Math.abs(hRect.top - mRect.top) < Math.max(mRect.height * 0.65, 160);
      if (verticallyOverlaps && Math.abs(hRect.left - mRect.left) > 120) {
        originalLayoutHint = mRect.left > hRect.left ? 'split-media-right' : 'split-media-left';
      }
    }

    return {
      bgColor: secBg,
      surfaceColor: secBg === bgColor ? surfaceColor : secBg,
      textColor: secText,
      mutedColor: secDark ? 'rgba(242,242,242,0.65)' : 'rgba(22,22,22,0.62)',
      accentColor,
      borderColor: secDark ? 'rgba(242,242,242,0.14)' : 'rgba(22,22,22,0.12)',
      borderRadius: secR,
      textAlign: secHCs.textAlign === 'center' ? 'center' : 'left',
      fontFamily: secHCs.fontFamily || fontFamily,
      cardShadow: cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : cardShadow,
      originalLayoutHint,
    };
  };

  // 3. Media extractor
  const toAbsUrl = (u) => {
    if (!u) return '';
    try { return new URL(u, window.location.href).href; } catch (_) { return u; }
  };
  const formatTime = (sec) => {
    if (!Number.isFinite(sec) || sec <= 0) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };

  let videoFrozenCount = 0;
  let canvasFrozenCount = 0;

  const extractMediaFrom = (root, seenSrcs) => {
    const items = [];
    const mediaEls = [];
    root.querySelectorAll('img, video, canvas').forEach((el) => {
      if (isUiChrome(el)) return;
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const rPx = Math.round(parseFloat(cs.borderTopLeftRadius) || borderRadius);
      const fig = el.closest('figure');
      const caption = fig ? cleanText(fig.querySelector('figcaption')?.textContent) : '';
      const parentLink = el.closest('a')?.getAttribute('href');

      if (el.tagName === 'IMG') {
        const rawSrc = el.currentSrc || el.getAttribute('src') || el.getAttribute('data-src') || el.getAttribute('data-lazy-src');
        const abs = toAbsUrl(rawSrc);
        if (!abs || seenSrcs.has(abs)) return;
        const w = el.naturalWidth || Math.round(rect.width);
        const h = el.naturalHeight || Math.round(rect.height);
        if (Math.max(w, rect.width) < 72 || Math.max(h, rect.height) < 56) return;
        seenSrcs.add(abs);
        mediaEls.push(el);
        items.push({
          id: 'img-' + Math.random().toString(36).slice(2, 8),
          type: 'image',
          src: abs,
          alt: cleanText(el.alt) || caption || '作品图版',
          caption: caption || undefined,
          aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 1.5,
          naturalWidth: w,
          naturalHeight: h,
          borderRadius: rPx,
          objectFit: cs.objectFit === 'contain' ? 'contain' : 'cover',
          sourceUrl: parentLink ? toAbsUrl(parentLink) : undefined,
        });
      } else if (el.tagName === 'VIDEO') {
        if (rect.width < 100 || rect.height < 60) return;
        let poster = toAbsUrl(el.getAttribute('poster') || '');
        if (!poster) {
          try {
            const c = document.createElement('canvas');
            c.width = el.videoWidth || Math.round(rect.width);
            c.height = el.videoHeight || Math.round(rect.height);
            c.getContext('2d')?.drawImage(el, 0, 0, c.width, c.height);
            poster = c.toDataURL('image/jpeg', 0.82);
          } catch (_) {}
        }
        const vidSrc = toAbsUrl(el.currentSrc || el.querySelector('source')?.getAttribute('src') || '');
        const key = vidSrc || poster || ('vid-' + items.length);
        if (seenSrcs.has(key)) return;
        seenSrcs.add(key);
        mediaEls.push(el);
        videoFrozenCount++;
        const cur = formatTime(el.currentTime);
        const dur = formatTime(el.duration);
        items.push({
          id: 'vid-' + Math.random().toString(36).slice(2, 8),
          type: 'video',
          src: vidSrc || window.location.href,
          posterSrc: poster || undefined,
          alt: caption || '动态影像定格帧',
          caption: caption || undefined,
          aspectRatio: rect.height > 0 ? Number((rect.width / rect.height).toFixed(3)) : 1.778,
          naturalWidth: el.videoWidth || Math.round(rect.width),
          naturalHeight: el.videoHeight || Math.round(rect.height),
          borderRadius: rPx,
          timestamp: dur ? (cur || '00:00') + ' / ' + dur : 'MOTION STILL',
          sourceUrl: parentLink ? toAbsUrl(parentLink) : window.location.href,
        });
      } else if (el.tagName === 'CANVAS') {
        if (rect.width < 180 || rect.height < 120) return;
        try {
          const dataUrl = el.toDataURL('image/png');
          if (!dataUrl || dataUrl.length < 300 || seenSrcs.has(dataUrl)) return;
          seenSrcs.add(dataUrl);
          mediaEls.push(el);
          canvasFrozenCount++;
          items.push({
            id: 'cvs-' + Math.random().toString(36).slice(2, 8),
            type: 'video',
            src: window.location.href,
            posterSrc: dataUrl,
            alt: caption || '交互画布定格帧',
            aspectRatio: rect.height > 0 ? Number((rect.width / rect.height).toFixed(3)) : 1.6,
            naturalWidth: el.width,
            naturalHeight: el.height,
            borderRadius: rPx,
            timestamp: 'INTERACTIVE FRAME',
            sourceUrl: window.location.href,
          });
        } catch (_) {}
      }
    });

    root.querySelectorAll('div, figure, a, section').forEach((el) => {
      if (isUiChrome(el)) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 180 || rect.height < 120) return;
      const bgImg = getComputedStyle(el).backgroundImage;
      const match = bgImg && bgImg.match(/url\\(["']?([^"')]+)["']?\\)/i);
      if (match && match[1] && !match[1].startsWith('data:image/svg')) {
        const abs = toAbsUrl(match[1]);
        if (!seenSrcs.has(abs)) {
          seenSrcs.add(abs);
          mediaEls.push(el);
          items.push({
            id: 'bg-' + Math.random().toString(36).slice(2, 8),
            type: 'image',
            src: abs,
            alt: cleanText(el.getAttribute('aria-label')) || '背景视觉图版',
            aspectRatio: Number((rect.width / rect.height).toFixed(3)),
            naturalWidth: Math.round(rect.width),
            naturalHeight: Math.round(rect.height),
            borderRadius: Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius) || borderRadius),
          });
        }
      }
    });
    return { items, mediaEls };
  };

  // 4. Parse page structure
  setStep('正在保留原站分块样式与作品结构…');
  const firstH1 = Array.from(document.querySelectorAll('h1')).find((h) => !isUiChrome(h));
  const heroBlock = firstH1 ? (firstH1.closest('section, header, main > div') || document.body) : document.body;
  const coverStyle = extractSectionStyle(heroBlock, []);
  const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const siteTitle = cleanText(firstH1?.textContent) || cleanText(document.title.split(/[|\\-—·]/)[0]) || 'Portfolio Archive';
  const leadP = firstH1?.parentElement?.querySelector('p');
  const siteSubtitle = cleanText(leadP?.textContent) || cleanText(metaDesc) || cleanText(document.title);

  const about = { heading: '关于与理念', subheading: 'About', paragraphs: [], highlights: [] };
  const projects = [];
  const globalSeenMedia = new Set();

  const mainRoot = document.querySelector('main') || document.body;
  const candidateNodes = Array.from(
    mainRoot.querySelectorAll('article, section, [class*="project"], [class*="work"], [class*="case"], [class*="portfolio-item"]')
  ).filter((el) => {
    if (isUiChrome(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 200 && r.height >= 100;
  });

  const refinedBlocks = candidateNodes.filter((el) => {
    const childMatches = candidateNodes.filter((other) => other !== el && el.contains(other));
    return childMatches.length < 2;
  });

  const aboutRegex = /about|bio|profile|manifesto|studio|practice|关于|简介|理念|个人介绍|工作室/i;
  const yearRegex = /(19|20)\\d{2}(?:\\s*[-–—/]\\s*(?:(?:19|20)?\\d{2}|present|now|至今))?/i;

  for (const block of refinedBlocks) {
    const idAndCls = ((block.id || '') + ' ' + (typeof block.className === 'string' ? block.className : '')).toLowerCase();
    const heading = block.querySelector('h1, h2, h3, h4');
    const headingText = cleanText(heading?.textContent);
    const paras = Array.from(block.querySelectorAll('p'))
      .filter((p) => !isUiChrome(p))
      .map((p) => cleanText(p.textContent))
      .filter((t) => t.length >= 12);
    const { items: media, mediaEls } = extractMediaFrom(block, globalSeenMedia);
    const sectionStyle = extractSectionStyle(block, mediaEls);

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
    const tags = Array.from(block.querySelectorAll('li, [class*="tag"], [class*="badge"], [class*="category"], small'))
      .map((t) => cleanText(t.textContent))
      .filter((t) => t.length >= 2 && t.length <= 24 && t !== headingText)
      .slice(0, 4);

    if (media.length > 0) media[0].isHero = true;

    projects.push({
      id: 'proj-' + Math.random().toString(36).slice(2, 8),
      chapterId: 'ch-1',
      title: headingText || '作品 ' + (projects.length + 1),
      year: yearMatch ? yearMatch[0] : undefined,
      tags: Array.from(new Set(tags)),
      summary: paras[0] || '',
      paragraphs: paras.slice(1, 5),
      media,
      sourceUrl: linkEl ? toAbsUrl(linkEl.getAttribute('href')) : window.location.href,
      visible: true,
      layoutMode: 'original-flow',
      sectionStyle,
    });
  }

  let pageType = 'mixed';
  if (projects.length === 0) {
    const { items: fallbackMedia, mediaEls } = extractMediaFrom(mainRoot, globalSeenMedia);
    const fallbackParas = Array.from(mainRoot.querySelectorAll('p'))
      .filter((p) => !isUiChrome(p))
      .map((p) => cleanText(p.textContent))
      .filter((t) => t.length >= 12);
    if (fallbackMedia.length > 0 || fallbackParas.length > 0) {
      if (fallbackMedia.length > 0) fallbackMedia[0].isHero = true;
      pageType = 'project';
      projects.push({
        id: 'proj-' + Math.random().toString(36).slice(2, 8),
        chapterId: 'ch-1',
        title: siteTitle,
        subtitle: siteSubtitle !== siteTitle ? siteSubtitle : undefined,
        tags: [],
        summary: fallbackParas[0] || siteSubtitle || '',
        paragraphs: fallbackParas.slice(1, 6),
        media: fallbackMedia,
        sourceUrl: window.location.href,
        visible: true,
        layoutMode: 'original-flow',
        sectionStyle: extractSectionStyle(mainRoot, mediaEls),
      });
    }
  } else if (projects.length === 1 && window.location.pathname.length > 2) {
    pageType = 'project';
  }

  // Record ONLY PDF-compatibility micro-adjustments performed
  if (fixedChromeCount > 0) {
    printAdjustments.push('已剔除 ' + fixedChromeCount + ' 个不适合 PDF 的固定悬浮导航/按钮');
  }
  printAdjustments.push('已触发全部滚动入场动效与懒加载图片至最终静态');
  if (videoFrozenCount > 0) {
    printAdjustments.push('已将 ' + videoFrozenCount + ' 处视频转为定格静帧并保留原站回链');
  }
  if (canvasFrozenCount > 0) {
    printAdjustments.push('已将 ' + canvasFrozenCount + ' 处交互画布定格为高清静帧');
  }
  if (fontStylesheets.length > 0) {
    printAdjustments.push('已复制原站 ' + fontStylesheets.length + ' 份 Web 字体样式表');
  }

  const mailto = document.querySelector('a[href^="mailto:"]')?.getAttribute('href')?.replace(/^mailto:/i, '').split('?')[0] || '';
  const socials = [];
  const socialDomains = [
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
  const seenSocials = new Set();
  document.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    for (const [domain, label] of socialDomains) {
      if (href.toLowerCase().includes(domain) && !seenSocials.has(label)) {
        seenSocials.add(label);
        socials.push({ label, value: href.replace(/^https?:\\/\\/(www\\.)?/, '').replace(/\\/$/, '') });
      }
    }
  });

  const snapshot = {
    schemaVersion: '1.0',
    capturedAt: new Date().toISOString(),
    url: window.location.href,
    pageType,
    siteTitle,
    siteSubtitle,
    authorName: siteTitle,
    designDNA: {
      bgColor,
      surfaceColor,
      textColor,
      mutedColor,
      accentColor,
      borderColor,
      fontFamily,
      bodyFontFamily,
      fontStylesheets,
      borderRadius,
      cardShadow,
      typography: {
        headingSizePx,
        headingWeight: headingCs.fontWeight || '600',
        headingLineHeight,
        headingLetterSpacing: headingCs.letterSpacing === 'normal' ? '-0.01em' : headingCs.letterSpacing,
        bodySizePx,
        bodyWeight: pCs.fontWeight || '400',
        bodyLineHeight,
        textAlign,
      },
      themeMode,
    },
    coverStyle,
    coverImage: projects[0]?.media[0],
    about,
    chapters: [
      {
        id: 'ch-1',
        titleZh: '精选作品',
        titleEn: 'Selected Works',
        statement: '完整复制原站色彩、字体与排版规则整理而成的作品章节。',
        visible: true,
      },
    ],
    projects,
    colophon: {
      email: mailto,
      website: window.location.origin + window.location.pathname,
      location: '',
      socials,
      note: '本出版物完整沿用原网站色彩、字体与排版规则，仅针对纸质/PDF 分页与动态媒体做了必要适配。',
    },
    printAdjustments,
  };

  const jsonString = JSON.stringify(snapshot, null, 2);
  let autoCopied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(jsonString);
      autoCopied = true;
    }
  } catch (_) {}

  hud.remove();
  const totalImages = projects.reduce((acc, p) => acc + p.media.length, 0);
  const modal = document.createElement('div');
  modal.setAttribute(UI_ATTR, 'true');
  Object.assign(modal.style, {
    position: 'fixed',
    right: '24px',
    bottom: '24px',
    zIndex: '2147483647',
    width: '360px',
    background: '#171716',
    color: '#F5F4F0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif',
    fontSize: '13px',
    borderRadius: '10px',
    padding: '18px 20px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
    border: '1px solid rgba(255,255,255,0.14)',
  });

  modal.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<strong style="font-size:14px;">FOLIO 原站快照已复制</strong>' +
      '<button id="folio-close-btn" style="background:none;border:none;color:#A1A09A;cursor:pointer;font-size:16px;padding:2px 6px;">✕</button>' +
    '</div>' +
    '<div style="color:#B8B6AF;font-size:12px;line-height:1.6;margin-bottom:12px;">' +
      '作品 <strong style="color:#FFF;">' + projects.length + '</strong> 个 · 图版/视频 <strong style="color:#FFF;">' + totalImages + '</strong> 项 · 原站圆角 <strong style="color:#FFF;">' + borderRadius + 'px</strong>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:14px;align-items:center;">' +
      '<span title="原站背景" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + bgColor + ';"></span>' +
      '<span title="原站文字" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + textColor + ';"></span>' +
      '<span title="原站强调色" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + accentColor + ';"></span>' +
      '<span style="font-size:11px;color:#9E9C95;margin-left:4px;">' + (autoCopied ? '已自动复制到剪贴板' : '点击下方按钮复制或下载') + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:8px;">' +
      '<button id="folio-copy-btn" style="flex:1;padding:9px 12px;border-radius:6px;border:none;background:#F5F4F0;color:#171716;font-weight:600;font-size:12px;cursor:pointer;">一键复制 JSON</button>' +
      '<button id="folio-dl-btn" style="flex:1;padding:9px 12px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#F5F4F0;font-weight:500;font-size:12px;cursor:pointer;">下载 .json 文件</button>' +
    '</div>';

  document.body.appendChild(modal);

  modal.querySelector('#folio-close-btn').onclick = () => modal.remove();
  modal.querySelector('#folio-copy-btn').onclick = async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(jsonString);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = jsonString;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.textContent = '已复制，返回工作台粘贴 ✓';
    setTimeout(() => (btn.textContent = '一键复制 JSON'), 2500);
  };
  modal.querySelector('#folio-dl-btn').onclick = () => {
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (siteTitle.replace(/[^\\w\\u4e00-\\u9fa5-]+/g, '_') || 'folio-snapshot') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  console.log('[FOLIO] 原站快照已就绪:', snapshot);
})();`;
}
