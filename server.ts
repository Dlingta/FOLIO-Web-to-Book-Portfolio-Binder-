import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB limit for HTML/CSS payloads

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIP(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIPv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true; // link-local
    }
    if (normalized.startsWith('::ffff:')) {
      const v4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
      return v4Mapped ? isPrivateOrReservedIPv4(v4Mapped[1]) : true;
    }
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('请输入有效的 http:// 或 https:// 网页链接。');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http:// 或 https:// 协议的公开网页链接。');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('不允许抓取本地或内网地址。');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIP(host)) {
      throw new Error('不允许抓取私有或保留 IP 地址。');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('无法解析该网页域名，请检查链接是否可公开访问。');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIP(rec.address)) {
      throw new Error('目标域名解析到了受限网络地址，已拒绝抓取。');
    }
  }
  return parsed;
}

async function fetchPublicTextResource(
  initialUrl: string
): Promise<{ finalUrl: string; contentType: string; body: string }> {
  let currentUrl = (await validatePublicUrl(initialUrl)).href;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; FolioPortfolioBinder/1.0)',
          Accept: 'text/html,text/css,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          throw new Error('目标网页重定向次数过多或地址无效。');
        }
        const nextUrl = new URL(location, currentUrl).href;
        currentUrl = (await validatePublicUrl(nextUrl)).href;
        continue;
      }

      if (!response.ok) {
        throw new Error(`目标网页返回状态码 ${response.status}`);
      }

      const contentType = (response.headers.get('content-type') || 'text/html').toLowerCase();
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('text/css') &&
        !contentType.includes('application/xhtml') &&
        !contentType.includes('text/plain')
      ) {
        throw new Error('目标地址不是有效的网页或样式表内容。');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        return { finalUrl: currentUrl, contentType, body: text.slice(0, MAX_BYTES) };
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_BYTES) {
            await reader.cancel();
            throw new Error('网页体积超出 3MB 上限。');
          }
          chunks.push(value);
        }
      }

      const merged = Buffer.concat(chunks);
      return {
        finalUrl: currentUrl,
        contentType,
        body: merged.toString('utf-8'),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('未能获取目标网页内容。');
}

async function startServer() {
  const app = express();

  app.get('/api/fetch-site', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: '请提供要抓取的网页链接 (url)。' });
      return;
    }

    try {
      const result = await fetchPublicTextResource(rawUrl);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === 'AbortError'
            ? '请求目标网站超时，请稍后重试。'
            : err.message
          : '无法抓取目标网页。';
      res.status(422).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FOLIO workbench server running on http://localhost:${PORT}`);
  });
}

startServer();
