import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileJson,
  FolderPlus,
  Link2,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { buildConsoleCaptureScript } from '../captureScript';
import {
  BookDocument,
  SavedVersion,
  SiteSnapshot,
  createId,
  normalizeIncomingSnapshot,
} from '../types';

interface ImportModalProps {
  initialTab?: 'capture' | 'url' | 'versions';
  currentDoc: BookDocument;
  savedVersions: SavedVersion[];
  onClose: () => void;
  onReplaceWithSnapshot: (snapshot: SiteSnapshot, sourceLabel: string) => void;
  onAppendSnapshot: (snapshot: SiteSnapshot) => void;
  onSaveVersion: (name: string) => void;
  onLoadVersion: (version: SavedVersion) => void;
  onDeleteVersion: (id: string) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  initialTab = 'capture',
  currentDoc,
  savedVersions,
  onClose,
  onReplaceWithSnapshot,
  onAppendSnapshot,
  onSaveVersion,
  onLoadVersion,
  onDeleteVersion,
}) => {
  const [tab, setTab] = useState<'capture' | 'url' | 'versions'>(initialTab);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Quick URL / Manual Project append state
  const [quickUrl, setQuickUrl] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickYear, setQuickYear] = useState('2026');
  const [quickSummary, setQuickSummary] = useState('');
  const [quickImages, setQuickImages] = useState('');

  // Version manager state
  const [versionNameInput, setVersionNameInput] = useState(
    `${currentDoc.snapshot.siteTitle} · 投递版 ${new Date().toLocaleDateString('zh-CN')}`
  );

  const captureScript = useMemo(() => buildConsoleCaptureScript(), []);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(captureScript);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2600);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = captureScript;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2600);
    }
  };

  const parseJsonText = (): SiteSnapshot | null => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmed = jsonInput.trim();
    if (!trimmed) {
      setErrorMsg('请先粘贴捕获脚本生成的 JSON 快照，或上传 .json 文件。');
      return null;
    }
    try {
      const parsed = JSON.parse(trimmed);
      return normalizeIncomingSnapshot(parsed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `JSON 解析失败：${err.message}`
          : 'JSON 格式有误，请确认已完整复制。'
      );
      return null;
    }
  };

  const handleReplace = () => {
    const snap = parseJsonText();
    if (!snap) return;
    onReplaceWithSnapshot(snap, snap.url ? `已捕获 · ${snap.url.replace(/^https?:\/\//, '')}` : '已导入网页快照');
    onClose();
  };

  const handleAppend = () => {
    const snap = parseJsonText();
    if (!snap) return;
    onAppendSnapshot(snap);
    setSuccessMsg(`已将「${snap.siteTitle}」（${snap.projects.length} 个项目）追加至当前书本大纲。`);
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

  const handleQuickAppend = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!quickTitle.trim()) {
      setErrorMsg('请输入作品或子页面标题。');
      return;
    }
    const urls = quickImages
      .split(/\n+/)
      .map((u) => u.trim())
      .filter(Boolean);

    const media = urls.map((src, idx) => ({
      id: createId('m'),
      type: 'image' as const,
      src,
      alt: `${quickTitle.trim()} 图版 ${idx + 1}`,
      aspectRatio: 1.5,
      borderRadius: currentDoc.snapshot.designDNA.borderRadius,
      isHero: idx === 0,
    }));

    const syntheticSnapshot: SiteSnapshot = {
      ...currentDoc.snapshot,
      capturedAt: new Date().toISOString(),
      url: quickUrl.trim() || currentDoc.snapshot.url,
      pageType: 'project',
      projects: [
        {
          id: createId('proj'),
          chapterId: currentDoc.snapshot.chapters[0]?.id || 'ch-1',
          title: quickTitle.trim(),
          year: quickYear.trim() || undefined,
          tags: [],
          summary: quickSummary.trim(),
          paragraphs: [],
          media,
          sourceUrl: quickUrl.trim() || undefined,
          visible: true,
          layoutMode: 'original-flow',
        },
      ],
    };
    onAppendSnapshot(syntheticSnapshot);
    setSuccessMsg(`已将「${quickTitle.trim()}」追加到当前书本。`);
    setQuickTitle('');
    setQuickSummary('');
    setQuickImages('');
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[88vh] bg-[#FAF9F7] border border-[#DCDAD3] rounded-lg shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E0DA] flex items-center justify-between bg-white">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1A1917]">
              网站捕获、多页追加与投递版本
            </h2>
            <p className="text-[12px] text-[#6E6B64] mt-0.5">
              支持 GitHub Pages、Next.js / React SPA、Framer 与静态作品集网站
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
              setTab('capture');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'capture'
                ? 'border-[#1A1917] text-[#1A1917]'
                : 'border-transparent text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            真实网站捕获脚本（推荐）
          </button>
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
            URL 快捷填充与追加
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
          {tab === 'capture' && (
            <>
              {/* Step 1: Copy script */}
              <div className="p-4 bg-white border border-[#E2E0DA] rounded-md space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-[#1A1917]">
                      01. 复制网页捕获脚本，在原网站 Console 运行
                    </div>
                    <p className="text-[11.5px] text-[#6E6B64] mt-1 leading-relaxed">
                      脚本将自动分段滚动触发懒加载与入场动效、提取原站 Design DNA（底色/字色/强调色/字体/圆角）、过滤悬浮导航，并截取视频定格帧打包为 JSON。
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
                          <span>已复制捕获脚本</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>复制网页捕获脚本</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-[11.5px] text-[#5C5952] bg-[#F6F5F1] px-3 py-2 rounded leading-relaxed">
                  运行方式：打开你的作品集网站（如 GitHub Pages 网址） → 按{' '}
                  <span className="font-mono font-medium text-[#1A1917]">F12</span> 打开开发者工具 → 切换至{' '}
                  <span className="font-mono font-medium text-[#1A1917]">Console</span> 面板 → 粘贴并回车（若浏览器首次提示粘贴安全保护，输入{' '}
                  <span className="font-mono font-medium text-[#1A1917]">allow pasting</span> 回车即可）。完成后页面右下角会弹出「一键复制 JSON」与「下载 .json 文件」浮层。
                </div>

                {showScriptCode && (
                  <pre className="p-3 bg-[#181817] text-[#E6E4DD] text-[11px] font-mono rounded max-h-44 overflow-auto leading-relaxed">
                    {captureScript}
                  </pre>
                )}
              </div>

              {/* Step 2: Paste or upload JSON */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-[#1A1917]">
                    02. 粘贴 SiteSnapshot JSON 或上传 .json 文件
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
                  rows={7}
                  value={jsonInput}
                  onChange={(e) => {
                    setJsonInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder='在此粘贴捕获脚本输出的 JSON（例如 { "schemaVersion": "1.0", "siteTitle": "...", "designDNA": { ... }, "projects": [...] } ）'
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

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11.5px] text-[#6E6B64]">
                    多页作品集可先抓首页「替换为新书本」，再抓 About 或子项目页「追加到当前书本」。
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAppend}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1A1917] bg-white border border-[#DCDAD3] hover:bg-[#F2F1EE] rounded transition-colors whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>追加到当前书本</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReplace}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] rounded transition-colors whitespace-nowrap"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>替换为新书本</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'url' && (
            <form onSubmit={handleQuickAppend} className="space-y-4">
              <div className="text-[12px] text-[#6E6B64] leading-relaxed">
                若某个子项目尚未跑脚本，可直接通过链接与图版地址快速追加到当前书本，自动继承现有 Design DNA。
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <label className="block text-[11.5px] font-medium text-[#6E6B64] mb-1">
                    作品 / 子页面标题 *
                  </label>
                  <input
                    className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="例如：滨海风声装置 / Coastal Acoustic Pavilion"
                  />
                </div>
                <div className="col-span-4">
                  <label className="block text-[11.5px] font-medium text-[#6E6B64] mb-1">年份</label>
                  <input
                    className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                    value={quickYear}
                    onChange={(e) => setQuickYear(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#6E6B64] mb-1">
                  原页面 URL（将作为可点击 PDF 回链）
                </label>
                <input
                  className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="https://username.github.io/portfolio/project-a"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#6E6B64] mb-1">
                  项目概述
                </label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                  value={quickSummary}
                  onChange={(e) => setQuickSummary(e.target.value)}
                  placeholder="简述项目背景、材料工艺或交互设计思路…"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[#6E6B64] mb-1">
                  图版图片 URL（每行一个，首行自动设为项目主图）
                </label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 font-mono text-[11.5px] bg-white border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                  value={quickImages}
                  onChange={(e) => setQuickImages(e.target.value)}
                  placeholder="https://username.github.io/portfolio/images/01.jpg"
                />
              </div>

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

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] rounded transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>追加到当前书本大纲</span>
                </button>
              </div>
            </form>
          )}

          {tab === 'versions' && (
            <div className="space-y-5">
              <div className="p-4 bg-white border border-[#E2E0DA] rounded-md space-y-3">
                <div className="text-[13px] font-semibold text-[#1A1917]">
                  保存当前装帧状态为独立投递版本
                </div>
                <p className="text-[11.5px] text-[#6E6B64]">
                  针对不同画廊、事务所或岗位隐藏特定项目并加入专属致信后，可保存在浏览器本地随时切换。
                </p>
                <div className="flex gap-2">
                  <input
                    className="flex-1 px-3 py-2 text-[12.5px] bg-[#FAF9F7] border border-[#DCDAD3] rounded focus:outline-none focus:border-[#1A1917]"
                    value={versionNameInput}
                    onChange={(e) => setVersionNameInput(e.target.value)}
                    placeholder="输入版本名称，如：2026 策展投递精简版"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!versionNameInput.trim()) return;
                      onSaveVersion(versionNameInput.trim());
                      setSuccessMsg(`已保存投递版本「${versionNameInput.trim()}」。`);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#1A1917] hover:bg-[#2F2E2B] rounded transition-colors whitespace-nowrap shrink-0"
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
                    暂无已保存的投递版本，点击上方「保存版本」即可建立快照。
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
