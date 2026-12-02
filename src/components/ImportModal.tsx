import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  FileJson,
  FolderPlus,
  Globe,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { buildConsoleCaptureScript } from '../captureScript';
import { DiscoveredSubpage, extractSiteFromUrl } from '../urlExtractor';
import {
  BookDocument,
  SavedVersion,
  SiteSnapshot,
  normalizeIncomingSnapshot,
} from '../types';

interface ImportModalProps {
  initialTab?: 'url' | 'spa-fallback' | 'versions';
  currentDoc: BookDocument | null;
  discoveredLinks: DiscoveredSubpage[];
  savedVersions: SavedVersion[];
  onClose: () => void;
  onReplaceWithSnapshot: (
    snapshot: SiteSnapshot,
    sourceLabel: string,
    discovered?: DiscoveredSubpage[]
  ) => void;
  onAppendSnapshot: (snapshot: SiteSnapshot, discovered?: DiscoveredSubpage[]) => void;
  onSaveVersion: (name: string) => void;
  onLoadVersion: (version: SavedVersion) => void;
  onDeleteVersion: (id: string) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  initialTab = 'url',
  currentDoc,
  discoveredLinks,
  savedVersions,
  onClose,
  onReplaceWithSnapshot,
  onAppendSnapshot,
  onSaveVersion,
  onLoadVersion,
  onDeleteVersion,
}) => {
  const [tab, setTab] = useState<'url' | 'spa-fallback' | 'versions'>(initialTab);

  // Direct URL fetch state
  const [urlInput, setUrlInput] = useState('');
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [appendingUrl, setAppendingUrl] = useState<string | null>(null);
  const [spaWarning, setSpaWarning] = useState(false);

  // SPA fallback script / JSON state
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Version manager state
  const [versionNameInput, setVersionNameInput] = useState(
    `${currentDoc?.snapshot.siteTitle || '我的作品集'} · 投递版 ${new Date().toLocaleDateString('zh-CN')}`
  );

  const captureScript = useMemo(() => buildConsoleCaptureScript(), []);

  const handleFetchUrl = async (mode: 'replace' | 'append', overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setErrorMsg('请输入你的作品集网页链接（例如 https://username.github.io/portfolio）。');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setSpaWarning(false);
    if (overrideUrl) {
      setAppendingUrl(overrideUrl);
    } else {
      setIsLoadingUrl(true);
    }

    try {
      const result = await extractSiteFromUrl(target, (step) => setLoadingStep(step));
      if (result.isLikelyClientSpa) {
        setSpaWarning(true);
        setErrorMsg(
          '已连接到该网址，但检测到页面内容由客户端 JS 动态渲染（初始 HTML 暂无正文与图片）。可切换至「动态 SPA 备用抓取」完整提取渲染后的页面。'
        );
        return;
      }

      const hostLabel = result.snapshot.url.replace(/^https?:\/\//, '');
      if (mode === 'replace' || !currentDoc) {
        onReplaceWithSnapshot(result.snapshot, `原站直出 · ${hostLabel}`, result.discoveredLinks);
        onClose();
      } else {
        onAppendSnapshot(result.snapshot, result.discoveredLinks);
        setSuccessMsg(
          `已将「${result.snapshot.siteTitle}」（${result.snapshot.projects.length} 个项目）追加至当前书本大纲。`
        );
        if (!overrideUrl) setUrlInput('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '读取网页失败，请检查链接是否可公开访问。');
    } finally {
      setIsLoadingUrl(false);
      setAppendingUrl(null);
      setLoadingStep('');
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(captureScript);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = captureScript;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const parseJsonText = (): SiteSnapshot | null => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmed = jsonInput.trim();
    if (!trimmed) {
      setErrorMsg('请先粘贴快照 JSON，或上传 .json 文件。');
      return null;
    }
    try {
      return normalizeIncomingSnapshot(JSON.parse(trimmed));
    } catch (err) {
      setErrorMsg(err instanceof Error ? `JSON 解析失败：${err.message}` : 'JSON 格式有误。');
      return null;
    }
  };

  const handleReplaceJson = () => {
    const snap = parseJsonText();
    if (!snap) return;
    onReplaceWithSnapshot(
      snap,
      snap.url ? `原站直出 · ${snap.url.replace(/^https?:\/\//, '')}` : '已导入网页快照'
    );
    onClose();
  };

  const handleAppendJson = () => {
    const snap = parseJsonText();
    if (!snap) return;
    onAppendSnapshot(snap);
    setSuccessMsg(`已将「${snap.siteTitle}」（${snap.projects.length} 个项目）追加至当前书本。`);
    setJsonInput('');
  };

  const handleFileUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setJsonInput(text);
      setErrorMsg(null);
      setSuccessMsg(`已读取文件「${file.name}」，点击下方按钮替换或追加到书本。`);
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[720px] max-h-[88vh] bg-[#FAF9F7] border border-[#DCDAD3] rounded-lg shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E0DA] flex items-center justify-between bg-white">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1A1917]">
              输入网页链接、追加子页面与投递版本
            </h2>
            <p className="text-[12px] text-[#6E6B64] mt-0.5">
              直接解析原网站 HTML 与样式表，100% 沿用原网页色彩、字体与排版规则
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#6E6B64] hover:text-[#1A1917] hover:bg-[#F2F1EE] transition-colors"
            aria-label="关闭窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 bg-white border-b border-[#E2E0DA] flex gap-6 text-[12.5px]">
          <button
            type="button"
            onClick={() => {
              setTab('url');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'url'
                ? 'border-[#1A1917] text-[#1A1917]'
                : 'border-transparent text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            直接输入网页链接（推荐）
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('spa-fallback');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'spa-fallback'
                ? 'border-[#1A1917] text-[#1A1917]'
                : 'border-transparent text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            动态 SPA 备用抓取 / JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('versions');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'versions'
                ? 'border-[#1A1917] text-[#1A1917]'
                : 'border-transparent text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            投递版本库 ({savedVersions.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto studio-scroll p-6 space-y-5">
          {tab === 'url' && (
            <div className="space-y-5">
              <div className="p-4 bg-white border border-[#E2E0DA] rounded-md space-y-3.5">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#1A1917] mb-1">
                    作品集网页链接（URL）
                  </label>
                  <p className="text-[11.5px] text-[#6E6B64]">
                    输入 GitHub Pages、个人域名或任意公开静态/服务端渲染作品集网址，自动提取原站样式与内容。
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Globe className="w-4 h-4 text-[#85827A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        setErrorMsg(null);
                        setSpaWarning(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !isLoadingUrl) {
                          e.preventDefault();
                          handleFetchUrl(currentDoc ? 'replace' : 'replace');
                        }
                      }}
                      placeholder="https://your-name.github.io/portfolio"
                      className="w-full pl-9 pr-3 py-2.5 text-[13px] bg-[#FAF9F7] border border-[#DCDAD3] rounded-md text-[#1A1917] focus:outline-none focus:border-[#1A1917]"
                    />
                  </div>
                </div>

                {isLoadingUrl && (
                  <div className="flex items-center gap-2 text-[12px] text-[#5C5952]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{loadingStep || '正在连接并解析目标网页…'}</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="text-[12px] text-[#B84A27] bg-[#FDF2EE] border border-[#F2CFC2] px-3 py-2.5 rounded space-y-2">
                    <div>{errorMsg}</div>
                    {spaWarning && (
                      <button
                        type="button"
                        onClick={() => setTab('spa-fallback')}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold underline underline-offset-2 text-[#1A1917]"
                      >
                        <span>前往「动态 SPA 备用抓取」</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {successMsg && (
                  <div className="text-[12px] text-[#286340] bg-[#EEF7F1] border border-[#C6E2D0] px-3 py-2 rounded">
                    {successMsg}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {currentDoc && (
                    <button
                      type="button"
                      disabled={isLoadingUrl}
                      onClick={() => handleFetchUrl('append')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1A1917] bg-white border border-[#DCDAD3] hover:bg-[#F2F1EE] disabled:opacity-50 rounded transition-colors whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>作为子页追加到当前书本</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isLoadingUrl}
                    onClick={() => handleFetchUrl('replace')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] disabled:opacity-50 rounded transition-colors whitespace-nowrap"
                  >
                    {isLoadingUrl ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                    <span>读取网页并生成书本</span>
                  </button>
                </div>
              </div>

              {/* Discovered sub-pages for 1-click multi-page stitching */}
              {currentDoc && discoveredLinks.length > 0 && (
                <div className="space-y-2.5">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[#1A1917]">
                      已从当前网站发现的站内子页面
                    </div>
                    <p className="text-[11.5px] text-[#6E6B64] mt-0.5">
                      点击任意子页面链接即可一键抓取并追加到同一本 PDF 作品集中
                    </p>
                  </div>
                  <div className="divide-y divide-[#E2E0DA] bg-white border border-[#E2E0DA] rounded-md">
                    {discoveredLinks.map((item) => {
                      const busy = appendingUrl === item.url;
                      return (
                        <div
                          key={item.url}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium text-[#1A1917] truncate">
                              {item.label}
                            </div>
                            <div className="text-[11px] font-mono text-[#85827A] truncate">
                              {item.url.replace(/^https?:\/\//, '')}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(appendingUrl) || isLoadingUrl}
                            onClick={() => handleFetchUrl('append', item.url)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11.5px] font-medium text-[#1A1917] bg-[#F2F1EE] hover:bg-[#E5E2DA] disabled:opacity-50 rounded transition-colors whitespace-nowrap shrink-0"
                          >
                            {busy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Plus className="w-3 h-3" />
                            )}
                            <span>{busy ? '读取中…' : '追加此页'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'spa-fallback' && (
            <>
              <div className="p-4 bg-white border border-[#E2E0DA] rounded-md space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-[#1A1917]">
                      备用方式：针对纯前端 JS 动态渲染页面（React / Vue / Framer SPA）
                    </div>
                    <p className="text-[11.5px] text-[#6E6B64] mt-1 leading-relaxed">
                      如果直接输入链接时发现目标页面依赖浏览器执行 JS 才渲染正文或包含 Canvas/WebGL，可在目标网页 Console 运行捕获脚本并导入 JSON。
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowScriptCode((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-[#1A1917] bg-[#F2F1EE] hover:bg-[#E7E5DE] rounded transition-colors whitespace-nowrap"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{showScriptCode ? '收起源码' : '查看脚本'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] rounded transition-colors whitespace-nowrap"
                    >
                      {copiedScript ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>已复制脚本</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>复制备用脚本</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {showScriptCode && (
                  <pre className="p-3 bg-[#181817] text-[#E6E4DD] text-[11px] font-mono rounded max-h-44 overflow-auto leading-relaxed">
                    {captureScript}
                  </pre>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-[#1A1917]">
                    粘贴快照 JSON 或上传 .json 文件
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium text-[#1A1917] bg-white border border-[#DCDAD3] hover:bg-[#F2F1EE] rounded transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>上传 .json 文件</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={jsonInput}
                  onChange={(e) => {
                    setJsonInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder='粘贴 SiteSnapshot JSON…'
                  className="w-full p-3 font-mono text-[11.5px] bg-white border border-[#DCDAD3] rounded-md text-[#1A1917] focus:outline-none focus:border-[#1A1917]"
                />

                {errorMsg && (
                  <div className="text-[12px] text-[#B84A27] bg-[#FDF2EE] border border-[#F2CFC2] px-3 py-2 rounded">
                    {errorMsg}
                  </div>
                )}
                {successMsg && (
                  <div className="text-[12px] text-[#286340] bg-[#EEF7F1] border border-[#C6E2D0] px-3 py-2 rounded">
                    {successMsg}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  {currentDoc && (
                    <button
                      type="button"
                      onClick={handleAppendJson}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1A1917] bg-white border border-[#DCDAD3] hover:bg-[#F2F1EE] rounded transition-colors whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>追加到当前书本</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleReplaceJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] rounded transition-colors whitespace-nowrap"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>替换为新书本</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'versions' && (
            <div className="space-y-5">
              <div className="p-4 bg-white border border-[#E2E0DA] rounded-md space-y-3">
                <div className="text-[13px] font-semibold text-[#1A1917]">
                  保存当前装帧状态为独立投递版本
                </div>
                <p className="text-[11.5px] text-[#6E6B64]">
                  针对不同投递对象隐藏特定项目并补充专属致信或简历后，可保存在浏览器本地随时切换。
                </p>
                <div className="flex gap-2">
                  <input
                    className="flex-1 px-3 py-2 text-[12.5px] bg-[#FAF9F7] border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                    value={versionNameInput}
                    onChange={(e) => setVersionNameInput(e.target.value)}
                    placeholder="输入版本名称，如：2026 春季投递精简版"
                  />
                  <button
                    type="button"
                    disabled={!currentDoc}
                    onClick={() => {
                      if (!versionNameInput.trim() || !currentDoc) return;
                      onSaveVersion(versionNameInput.trim());
                      setSuccessMsg(`已保存投递版本「${versionNameInput.trim()}」。`);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] disabled:opacity-40 rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>保存版本</span>
                  </button>
                </div>
                {successMsg && (
                  <div className="text-[12px] text-[#286340] bg-[#EEF7F1] border border-[#C6E2D0] px-3 py-2 rounded">
                    {successMsg}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-[12px] font-semibold text-[#1A1917]">已保存的本地版本</div>
                {savedVersions.length === 0 ? (
                  <div className="p-6 text-center text-[12px] text-[#85827A] border border-dashed border-[#DCDAD3] rounded">
                    暂无已保存的投递版本。
                  </div>
                ) : (
                  savedVersions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between gap-3 p-3.5 bg-white border border-[#E2E0DA] rounded"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[#1A1917] truncate">
                          {ver.name}
                        </div>
                        <div className="text-[11px] text-[#6E6B64] font-mono tabular-nums mt-0.5">
                          {new Date(ver.savedAt).toLocaleString('zh-CN')} · 共 {ver.pageCount} 页 ·{' '}
                          {ver.doc.bindingSettings.pageFormat}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadVersion(ver);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-[11.5px] font-medium text-[#1A1917] bg-[#F2F1EE] hover:bg-[#E5E2DA] rounded transition-colors"
                        >
                          载入此版本
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVersion(ver.id)}
                          className="p-1.5 text-[#85827A] hover:text-[#B84A27] rounded transition-colors"
                          title="删除版本"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
