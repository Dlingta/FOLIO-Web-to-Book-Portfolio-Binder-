/**
 * Generates a self-contained zero-dependency console capture script.
 * Creators paste this into Chrome/Edge/Safari DevTools Console on their live portfolio
 * (including GitHub Pages, React/Next.js SPAs, Webflow, Framer, static HTML sites).
 */
export function buildConsoleCaptureScript(): string {
  return `(async function FolioWebToBookCapture() {
  const UI_ATTR = 'data-folio-capture-ui';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const cleanText = (str) => (str || '').replace(/\\s+/g, ' ').trim();

  // Remove any previous capture overlay
  document.querySelectorAll('[' + UI_ATTR + ']').forEach((el) => el.remove());

  // Mount minimal status HUD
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
  hud.innerHTML = '<div style="font-weight:600;margin-bottom:4px;">FOLIO 网页原貌捕获中…</div><div id="folio-hud-step" style="opacity:0.75;font-size:12px;">正在平滑滚动以唤醒懒加载与入场动效</div>';
  document.body.appendChild(hud);
  const setStep = (msg) => {
    const el = hud.querySelector('#folio-hud-step');
    if (el) el.textContent = msg;
  };

  // 1. Stepped scroll to trigger lazy images & scroll-reveal animations
  const initialY = window.scrollY;
  const viewH = window.innerHeight || 800;
  const maxSteps = 28;
  let currentY = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
  await sleep(180);

  for (let i = 0; i < maxSteps; i++) {
    const docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    if (currentY + viewH >= docH - 10) break;
    currentY = Math.min(currentY + Math.round(viewH * 0.72), docH);
    window.scrollTo({ top: currentY, behavior: 'smooth' });
    setStep('正在触发懒加载与动效定格 (' + Math.min(100, Math.round(((currentY + viewH) / docH) * 100)) + '%)');
    await sleep(230);
  }
  window.scrollTo({ top: initialY, behavior: 'instant' });
  await sleep(250);

  // Wait for web fonts & visible images
  setStep('正在等待字体与高清图片就绪…');
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, sleep(2200)]);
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

  // Color helpers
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
  const isUiChrome = (el) => {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest('[' + UI_ATTR + ']')) return true;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'template', 'nav'].includes(tag)) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return true;
    if (cs.position === 'fixed' || cs.position === 'sticky') return true;
    const cls = (typeof el.className === 'string' ? el.className : '').toLowerCase();
    if (/cookie|toast|modal|drawer|back-to-top|floating-btn|navbar/.test(cls)) return true;
    return false;
  };

  // 2. Extract Design DNA
  setStep('正在分析原站视觉基因 (Design DNA)…');
  let bgRgb = null;
  for (const el of [document.body, document.documentElement, document.querySelector('main')]) {
    if (!el) continue;
    const parsed = parseRgba(getComputedStyle(el).backgroundColor);
    if (parsed && parsed.a > 0.15) {
      bgRgb = parsed;
      break;
    }
  }
  if (!bgRgb) bgRgb = { r: 255, g: 255, b: 255, a: 1 };
  const themeMode = luminance(bgRgb) < 0.45 ? 'dark' : 'light';
  const bgColor = rgbToHex(bgRgb);

  const bodyCs = getComputedStyle(document.body);
  const textRgb = parseRgba(bodyCs.color) || (themeMode === 'dark' ? { r: 240, g: 238, b: 232, a: 1 } : { r: 24, g: 24, b: 22, a: 1 });
  const textColor = rgbToHex(textRgb);

  const headingEl = document.querySelector('h1, h2');
  const fontFamily = headingEl ? getComputedStyle(headingEl).fontFamily : bodyCs.fontFamily;
  const bodyFontFamily = bodyCs.fontFamily;

  // Sample accent color from links/buttons/accent elements
  const accentCandidates = new Map();
  document.querySelectorAll('a, button, [class*="accent"], [class*="primary"], h1 span, h2 span').forEach((el) => {
    if (isUiChrome(el)) return;
    const cs = getComputedStyle(el);
    for (const prop of [cs.color, cs.backgroundColor, cs.borderColor]) {
      const c = parseRgba(prop);
      if (!c || c.a < 0.4) continue;
      const sat = saturation(c);
      const lum = luminance(c);
      if (sat > 0.28 && lum > 0.12 && lum < 0.88) {
        const hex = rgbToHex(c);
        accentCandidates.set(hex, (accentCandidates.get(hex) || 0) + 1);
      }
    }
  });
  let accentColor = themeMode === 'dark' ? '#C9A26B' : '#C84B2A';
  let topAccentCount = 0;
  accentCandidates.forEach((count, hex) => {
    if (count > topAccentCount) {
      topAccentCount = count;
      accentColor = hex;
    }
  });

  // Sample borderRadius & surfaceColor from cards / media containers
  const radiusFreq = new Map();
  let surfaceColor = themeMode === 'dark' ? '#17171A' : '#FFFFFF';
  document.querySelectorAll('article, figure, img, video, [class*="card"], [class*="project"], [class*="work"]').forEach((el) => {
    if (isUiChrome(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 80) return;
    const cs = getComputedStyle(el);
    const rVal = Math.round(parseFloat(cs.borderTopLeftRadius) || 0);
    if (rVal >= 0 && rVal <= 36) {
      radiusFreq.set(rVal, (radiusFreq.get(rVal) || 0) + 1);
    }
    const bg = parseRgba(cs.backgroundColor);
    if (bg && bg.a > 0.4) {
      const hex = rgbToHex(bg);
      if (hex !== bgColor) surfaceColor = hex;
    }
  });
  let borderRadius = 0;
  let topRadiusCount = 0;
  radiusFreq.forEach((count, val) => {
    if (count > topRadiusCount) {
      topRadiusCount = count;
      borderRadius = val;
    }
  });

  const mutedColor = themeMode === 'dark' ? 'rgba(240,239,234,0.62)' : 'rgba(26,25,23,0.62)';
  const borderColor = themeMode === 'dark' ? 'rgba(240,239,234,0.14)' : 'rgba(26,25,23,0.11)';

  // 3. Media extractor helper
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

  const extractMediaFrom = (root, seenSrcs) => {
    const items = [];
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

    // Also inspect background-image on large visual blocks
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
    return items;
  };

  // 4. Parse site title, about, projects & contact
  setStep('正在解析页面结构与作品模块…');
  const firstH1 = Array.from(document.querySelectorAll('h1')).find((h) => !isUiChrome(h));
  const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const siteTitle = cleanText(firstH1?.textContent) || cleanText(document.title.split(/[|\\-—·]/)[0]) || 'Portfolio Archive';
  const leadP = firstH1?.parentElement?.querySelector('p');
  const siteSubtitle = cleanText(leadP?.textContent) || cleanText(metaDesc) || cleanText(document.title);

  const about = { heading: '关于与理念', subheading: 'About & Practice', paragraphs: [], highlights: [] };
  const projects = [];
  const globalSeenMedia = new Set();

  // Gather candidate semantic containers
  const mainRoot = document.querySelector('main') || document.body;
  const candidateNodes = Array.from(
    mainRoot.querySelectorAll('article, section, [class*="project"], [class*="work"], [class*="case"], [class*="portfolio-item"]')
  ).filter((el) => {
    if (isUiChrome(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 200 && r.height >= 100;
  });

  // Deduplicate nested containers (prefer leaf project cards or top-level sections)
  const refinedBlocks = candidateNodes.filter((el) => {
    const childMatches = candidateNodes.filter((other) => other !== el && el.contains(other));
    if (childMatches.length >= 2) return false;
    return true;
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
      .filter((t) => t.length >= 16);
    const media = extractMediaFrom(block, globalSeenMedia);

    if (aboutRegex.test(idAndCls) || aboutRegex.test(headingText)) {
      if (headingText) about.heading = headingText;
      paras.forEach((p) => {
        if (!about.paragraphs.includes(p)) about.paragraphs.push(p);
      });
      if (!about.portrait && media.length > 0 && media[0].type === 'image') {
        about.portrait = media[0];
      }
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
      title: headingText || '精选作品 ' + (projects.length + 1),
      year: yearMatch ? yearMatch[0] : undefined,
      tags: Array.from(new Set(tags)),
      summary: paras[0] || '',
      paragraphs: paras.slice(1, 5),
      media,
      sourceUrl: linkEl ? toAbsUrl(linkEl.getAttribute('href')) : window.location.href,
      visible: true,
      layoutMode: 'original-flow',
    });
  }

  // Fallback for single-project detail pages or flat pages without <section>/<article>
  let pageType = 'mixed';
  if (projects.length === 0) {
    const fallbackMedia = extractMediaFrom(mainRoot, globalSeenMedia);
    const fallbackParas = Array.from(mainRoot.querySelectorAll('p'))
      .filter((p) => !isUiChrome(p))
      .map((p) => cleanText(p.textContent))
      .filter((t) => t.length >= 16);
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
      });
    }
  } else if (projects.length === 1 && window.location.pathname.length > 2) {
    pageType = 'project';
  }

  // Extract contact & social links for Colophon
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
      borderRadius,
      themeMode,
    },
    coverImage: projects[0]?.media[0],
    about,
    chapters: [
      {
        id: 'ch-1',
        titleZh: '精选作品',
        titleEn: 'Selected Works',
        statement: '完整承袭原网站视觉体系与比例语言整理而成的作品目录。',
        visible: true,
      },
    ],
    projects,
    colophon: {
      email: mailto,
      website: window.location.origin + window.location.pathname,
      location: '',
      socials,
      note: '本出版物由线上作品集原貌装帧生成。扫描二维码即可回到原网站体验完整动态内容。',
    },
  };

  const jsonString = JSON.stringify(snapshot, null, 2);
  let autoCopied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(jsonString);
      autoCopied = true;
    }
  } catch (_) {}

  // 5. Render interactive completion modal on target site (safe clipboard & .json download)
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
      '<strong style="font-size:14px;letter-spacing:0.01em;">FOLIO 网页快照已生成</strong>' +
      '<button id="folio-close-btn" style="background:none;border:none;color:#A1A09A;cursor:pointer;font-size:16px;padding:2px 6px;">✕</button>' +
    '</div>' +
    '<div style="color:#B8B6AF;font-size:12px;line-height:1.6;margin-bottom:12px;">' +
      '识别项目 <strong style="color:#FFF;">' + projects.length + '</strong> 个 · 图版/视频 <strong style="color:#FFF;">' + totalImages + '</strong> 项 · 模式 <strong style="color:#FFF;">' + (themeMode === 'dark' ? '深色' : '浅色') + '</strong> · 圆角 <strong style="color:#FFF;">' + borderRadius + 'px</strong>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:14px;align-items:center;">' +
      '<span title="背景色" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + bgColor + ';"></span>' +
      '<span title="文字色" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + textColor + ';"></span>' +
      '<span title="强调色" style="width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:' + accentColor + ';"></span>' +
      '<span style="font-size:11px;color:#9E9C95;margin-left:4px;">' + (autoCopied ? '已自动复制到剪贴板' : '请点击下方按钮复制或下载') + '</span>' +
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

  console.log('[FOLIO] 网页作品集快照已就绪:', snapshot);
})();`;
}
