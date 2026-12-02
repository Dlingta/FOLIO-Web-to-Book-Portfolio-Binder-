import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Plus,
  Star,
} from 'lucide-react';
import {
  BookDocument,
  Chapter,
  GlobalBindingSettings,
  PreflightIssue,
  PrintOnlyPage,
  ProjectItem,
  ProjectLayoutMode,
  SelectedNode,
  createId,
} from '../types';

interface InspectorPanelProps {
  doc: BookDocument;
  selected: SelectedNode;
  preflightIssues: PreflightIssue[];
  onSelectNode: (node: SelectedNode) => void;
  onUpdateBinding: (patch: Partial<GlobalBindingSettings>) => void;
  onUpdateCover: (patch: {
    siteTitle?: string;
    siteSubtitle?: string;
    authorName?: string;
    authorRole?: string;
  }) => void;
  onUpdateAbout: (patch: Partial<BookDocument['snapshot']['about']>) => void;
  onUpdateChapter: (chapterId: string, patch: Partial<Chapter>) => void;
  onUpdateProject: (projectId: string, patch: Partial<ProjectItem>) => void;
  onUpdatePrintOnly: (pageId: string, patch: Partial<PrintOnlyPage>) => void;
  onUpdateColophon: (patch: Partial<BookDocument['snapshot']['colophon']>) => void;
}

type InspectorTab = 'page' | 'dna' | 'preflight';

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  selected,
  preflightIssues,
  onSelectNode,
  onUpdateBinding,
  onUpdateCover,
  onUpdateAbout,
  onUpdateChapter,
  onUpdateProject,
  onUpdatePrintOnly,
  onUpdateColophon,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('page');
  const [newImageUrl, setNewImageUrl] = useState('');

  const { snapshot, bindingSettings } = doc;
  const dna = snapshot.designDNA;
  const warningCount = preflightIssues.filter((i) => i.severity === 'warning').length;

  const selectedChapter =
    selected.type === 'chapter'
      ? snapshot.chapters.find((c) => c.id === selected.id)
      : undefined;

  const selectedProject =
    selected.type === 'project'
      ? snapshot.projects.find((p) => p.id === selected.id)
      : undefined;

  const selectedPrintOnly =
    selected.type === 'print-only'
      ? doc.printOnlyPages.find((p) => p.id === selected.id)
      : undefined;

  const inputCls =
    'w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#DCDAD3] rounded text-[#1A1917] focus:outline-none focus:border-[#1A1917] transition-colors';
  const labelCls = 'block text-[11px] font-medium text-[#6E6B64] mb-1';

  const handleSetHeroMedia = (proj: ProjectItem, mediaId: string) => {
    const nextMedia = proj.media.map((m) => ({
      ...m,
      isHero: m.id === mediaId,
      hidden: m.id === mediaId ? false : m.hidden,
    }));
    onUpdateProject(proj.id, { media: nextMedia });
  };

  const handleToggleMediaHidden = (proj: ProjectItem, mediaId: string) => {
    const nextMedia = proj.media.map((m) =>
      m.id === mediaId ? { ...m, hidden: !m.hidden } : m
    );
    onUpdateProject(proj.id, { media: nextMedia });
  };

  const handleAddMediaUrl = (proj: ProjectItem) => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    onUpdateProject(proj.id, {
      media: [
        ...proj.media,
        {
          id: createId('media'),
          type: 'image',
          src: trimmed,
          alt: `${proj.title} 补充图版`,
          aspectRatio: 1.5,
          borderRadius: proj.sectionStyle?.borderRadius ?? dna.borderRadius,
          isHero: proj.media.length === 0,
        },
      ],
    });
    setNewImageUrl('');
  };

  return (
    <aside className="no-print w-[280px] shrink-0 bg-[#FAF9F7] border-l border-[#E2E0DA] flex flex-col h-full">
      {/* Segmented Inspector Tabs */}
      <div className="p-2.5 border-b border-[#E2E0DA]">
        <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#ECEAE4] rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('page')}
            className={`py-1.5 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'page'
                ? 'bg-white text-[#1A1917] shadow-xs'
                : 'text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            当前页
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dna')}
            className={`py-1.5 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'dna'
                ? 'bg-white text-[#1A1917] shadow-xs'
                : 'text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            原站与微调
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preflight')}
            className={`py-1.5 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'preflight'
                ? 'bg-white text-[#1A1917] shadow-xs'
                : 'text-[#6E6B64] hover:text-[#1A1917]'
            }`}
          >
            体检 ({preflightIssues.length})
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* TAB 1: CURRENT PAGE CONTENT & PDF MICRO-FIT */}
        {activeTab === 'page' && (
          <>
            {selected.type === 'cover' && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">封面信息微调</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">
                    底色、字体与对齐规则完全复制自原网页首屏
                  </p>
                </div>
                <div>
                  <label className={labelCls}>作品集主标题</label>
                  <input
                    className={inputCls}
                    value={snapshot.siteTitle}
                    onChange={(e) => onUpdateCover({ siteTitle: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>副标题 / 副标语</label>
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={snapshot.siteSubtitle}
                    onChange={(e) => onUpdateCover({ siteSubtitle: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>创作者 / 工作室署名</label>
                  <input
                    className={inputCls}
                    value={snapshot.authorName}
                    onChange={(e) => onUpdateCover({ authorName: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>身份 / 实践方向</label>
                  <input
                    className={inputCls}
                    value={snapshot.authorRole || ''}
                    onChange={(e) => onUpdateCover({ authorRole: e.target.value })}
                    placeholder="例如：空间建筑导演 · 展览叙事设计"
                  />
                </div>
              </div>
            )}

            {selected.type === 'about' && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">关于与理念页</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">直接沿用原站关于区配色与行高</p>
                </div>
                <div>
                  <label className={labelCls}>页面主标题</label>
                  <input
                    className={inputCls}
                    value={snapshot.about.heading}
                    onChange={(e) => onUpdateAbout({ heading: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>英文副眉标</label>
                  <input
                    className={inputCls}
                    value={snapshot.about.subheading || ''}
                    onChange={(e) => onUpdateAbout({ subheading: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>简介正文（空行或换行分段）</label>
                  <textarea
                    rows={7}
                    className={inputCls}
                    value={snapshot.about.paragraphs.join('\n\n')}
                    onChange={(e) =>
                      onUpdateAbout({
                        paragraphs: e.target.value
                          .split(/\n+/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>
              </div>
            )}

            {selected.type === 'toc' && (
              <div className="space-y-3">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">总目录自动索引</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">
                    自动继承原网页底色、字色、强调色与主字体，实时同步全书页码。
                  </p>
                </div>
                <div className="text-[12px] text-[#57544D] leading-relaxed bg-[#F2F1EE] p-3 rounded">
                  在左侧大纲调整章节顺序、隐藏项目或切换 16:9 / A4 画幅后，总目录页码会立即自动更新。
                </div>
              </div>
            )}

            {selected.type === 'chapter' && selectedChapter && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">章节扉页设定</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">自动沿用原站配色与字体气质</p>
                </div>
                <div>
                  <label className={labelCls}>章节中文名称</label>
                  <input
                    className={inputCls}
                    value={selectedChapter.titleZh}
                    onChange={(e) =>
                      onUpdateChapter(selectedChapter.id, { titleZh: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>章节英文名称</label>
                  <input
                    className={inputCls}
                    value={selectedChapter.titleEn}
                    onChange={(e) =>
                      onUpdateChapter(selectedChapter.id, { titleEn: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>策展导语（Statement）</label>
                  <textarea
                    rows={4}
                    className={inputCls}
                    value={selectedChapter.statement}
                    onChange={(e) =>
                      onUpdateChapter(selectedChapter.id, { statement: e.target.value })
                    }
                  />
                </div>
              </div>
            )}

            {selected.type === 'project' && selectedProject && (
              <div className="space-y-4">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">项目纸面微调</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">
                    完整保留本区块原网页底色、圆角与字色
                  </p>
                </div>

                {/* Per-section copied style preview */}
                {selectedProject.sectionStyle && (
                  <div className="p-2.5 bg-white border border-[#E2E0DA] rounded flex items-center justify-between text-[11px]">
                    <span className="text-[#6E6B64]">本区块复制原色</span>
                    <div className="flex items-center gap-1.5 font-mono">
                      <span
                        title={`区块底色 ${selectedProject.sectionStyle.bgColor}`}
                        className="w-4 h-4 rounded-xs border border-black/15"
                        style={{ backgroundColor: selectedProject.sectionStyle.bgColor || dna.bgColor }}
                      />
                      <span
                        title={`区块字色 ${selectedProject.sectionStyle.textColor}`}
                        className="w-4 h-4 rounded-xs border border-black/15"
                        style={{ backgroundColor: selectedProject.sectionStyle.textColor || dna.textColor }}
                      />
                      <span className="text-[#1A1917] ml-1">
                        R{selectedProject.sectionStyle.borderRadius ?? dna.borderRadius}px
                      </span>
                    </div>
                  </div>
                )}

                {/* PDF-only layout fit mode */}
                <div>
                  <label className={labelCls}>PDF 分页适配方式</label>
                  <div className="space-y-1.5">
                    {(
                      [
                        {
                          mode: 'original-flow',
                          title: '遵循原网页比例与排布',
                          desc: '按原站左右/多列几何直出，竖图防悬空',
                        },
                        {
                          mode: 'hero-bleed',
                          title: '首图满出血装裱',
                          desc: '适合超宽主图或视觉画廊页面',
                        },
                        {
                          mode: 'equal-height-grid',
                          title: '多图等高并置（防腰斩）',
                          desc: '防止多图跨页裁切，适合系列对照',
                        },
                      ] as Array<{ mode: ProjectLayoutMode; title: string; desc: string }>
                    ).map((opt) => {
                      const active = selectedProject.layoutMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() =>
                            onUpdateProject(selectedProject.id, { layoutMode: opt.mode })
                          }
                          className={`w-full text-left px-2.5 py-2 rounded border transition-colors ${
                            active
                              ? 'bg-[#1A1917] text-[#FAF9F7] border-[#1A1917]'
                              : 'bg-white text-[#1A1917] border-[#DCDAD3] hover:bg-[#F2F1EE]'
                          }`}
                        >
                          <div className="text-[12px] font-medium">{opt.title}</div>
                          <div
                            className={`text-[10.5px] mt-0.5 ${
                              active ? 'text-[#C8C5BC]' : 'text-[#6E6B64]'
                            }`}
                          >
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>归属章节</label>
                  <select
                    className={inputCls}
                    value={selectedProject.chapterId}
                    onChange={(e) =>
                      onUpdateProject(selectedProject.id, { chapterId: e.target.value })
                    }
                  >
                    {snapshot.chapters.map((ch, idx) => (
                      <option key={ch.id} value={ch.id}>
                        {String(idx + 1).padStart(2, '0')} · {ch.titleZh}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#E2E0DA]">
                  <div>
                    <label className={labelCls}>项目标题</label>
                    <input
                      className={inputCls}
                      value={selectedProject.title}
                      onChange={(e) =>
                        onUpdateProject(selectedProject.id, { title: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>副标题</label>
                    <input
                      className={inputCls}
                      value={selectedProject.subtitle || ''}
                      onChange={(e) =>
                        onUpdateProject(selectedProject.id, { subtitle: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>年份</label>
                      <input
                        className={inputCls}
                        value={selectedProject.year || ''}
                        onChange={(e) =>
                          onUpdateProject(selectedProject.id, { year: e.target.value })
                        }
                        placeholder="2026"
                      />
                    </div>
                    <div>
                      <label className={labelCls}>尺度 / 地点</label>
                      <input
                        className={inputCls}
                        value={selectedProject.scale || ''}
                        onChange={(e) =>
                          onUpdateProject(selectedProject.id, { scale: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>担任角色</label>
                    <input
                      className={inputCls}
                      value={selectedProject.role || ''}
                      onChange={(e) =>
                        onUpdateProject(selectedProject.id, { role: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>项目概述</label>
                    <textarea
                      rows={4}
                      className={inputCls}
                      value={selectedProject.summary}
                      onChange={(e) =>
                        onUpdateProject(selectedProject.id, { summary: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>补充段落</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={selectedProject.paragraphs.join('\n')}
                      onChange={(e) =>
                        onUpdateProject(selectedProject.id, {
                          paragraphs: e.target.value
                            .split(/\n+/)
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  </div>
                </div>

                {/* Image Filter & Hero Picker */}
                <div className="pt-3 border-t border-[#E2E0DA]">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-semibold text-[#1A1917]">
                      图版筛选与主视觉 ({selectedProject.media.filter((m) => !m.hidden).length}/
                      {selectedProject.media.length})
                    </label>
                    <span className="text-[10px] text-[#85827A]">星标设为主图</span>
                  </div>

                  <div className="space-y-2">
                    {selectedProject.media.map((m) => {
                      const thumbSrc = m.type === 'video' ? m.posterSrc : m.src;
                      return (
                        <div
                          key={m.id}
                          className={`flex items-center gap-2 p-1.5 rounded border border-[#E2E0DA] bg-white ${
                            m.hidden ? 'opacity-45' : ''
                          }`}
                        >
                          <div className="w-11 h-9 rounded-xs overflow-hidden bg-[#ECEAE4] shrink-0">
                            {thumbSrc ? (
                              <img
                                src={thumbSrc}
                                alt={m.alt}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[9px] text-[#6E6B64]">
                                {m.type === 'video' ? 'VID' : 'IMG'}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-[#1A1917] truncate">
                              {m.alt}
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-[#85827A]">
                              {m.type === 'video' ? '视频静帧' : `比例 ${m.aspectRatio.toFixed(2)}`}
                              {m.isHero ? ' · 主图' : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSetHeroMedia(selectedProject, m.id)}
                            title="设为项目主视觉 (Hero)"
                            className={`p-1 rounded transition-colors ${
                              m.isHero
                                ? 'text-[#B57B27]'
                                : 'text-[#A09D94] hover:text-[#1A1917]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${m.isHero ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleMediaHidden(selectedProject, m.id)}
                            title={m.hidden ? '显示此图版' : '隐藏多余装饰图'}
                            className="p-1 rounded text-[#6E6B64] hover:text-[#1A1917]"
                          >
                            {m.hidden ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-2.5 flex gap-1.5">
                    <input
                      className={inputCls}
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="补充图片 URL (https://...)"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddMediaUrl(selectedProject)}
                      title="添加图版"
                      className="px-2.5 py-1.5 bg-[#EFECE6] hover:bg-[#E5E2DA] rounded text-[#1A1917] shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {selected.type === 'print-only' && selectedPrintOnly && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">纸面专属页编辑</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">自动沿用原站颜色与字体</p>
                </div>
                <div>
                  <label className={labelCls}>页面标题</label>
                  <input
                    className={inputCls}
                    value={selectedPrintOnly.title}
                    onChange={(e) =>
                      onUpdatePrintOnly(selectedPrintOnly.id, { title: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>插入位置</label>
                  <select
                    className={inputCls}
                    value={selectedPrintOnly.insertAfter}
                    onChange={(e) =>
                      onUpdatePrintOnly(selectedPrintOnly.id, {
                        insertAfter: e.target.value as PrintOnlyPage['insertAfter'],
                      })
                    }
                  >
                    <option value="about">关于页之后</option>
                    <option value="toc">总目录之后</option>
                    <option value="end">所有项目之后、封底之前</option>
                  </select>
                </div>
                {selectedPrintOnly.kind === 'cover-letter' && (
                  <div>
                    <label className={labelCls}>收件称呼</label>
                    <input
                      className={inputCls}
                      value={selectedPrintOnly.recipient || ''}
                      onChange={(e) =>
                        onUpdatePrintOnly(selectedPrintOnly.id, { recipient: e.target.value })
                      }
                    />
                  </div>
                )}
                <div>
                  <label className={labelCls}>正文内容</label>
                  <textarea
                    rows={8}
                    className={inputCls}
                    value={selectedPrintOnly.body}
                    onChange={(e) =>
                      onUpdatePrintOnly(selectedPrintOnly.id, { body: e.target.value })
                    }
                  />
                </div>
              </div>
            )}

            {selected.type === 'colophon' && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">封底联络与矢量二维码</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">修改网址后二维码将实时重绘</p>
                </div>
                <div>
                  <label className={labelCls}>原站网址（用于生成二维码）</label>
                  <input
                    className={inputCls}
                    value={snapshot.colophon.website}
                    onChange={(e) => onUpdateColophon({ website: e.target.value })}
                    placeholder="https://your-portfolio.github.io"
                  />
                </div>
                <div>
                  <label className={labelCls}>联络邮箱</label>
                  <input
                    className={inputCls}
                    value={snapshot.colophon.email}
                    onChange={(e) => onUpdateColophon({ email: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>所在城市 / 地址</label>
                  <input
                    className={inputCls}
                    value={snapshot.colophon.location}
                    onChange={(e) => onUpdateColophon({ location: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>版权与装帧注记</label>
                  <textarea
                    rows={4}
                    className={inputCls}
                    value={snapshot.colophon.note}
                    onChange={(e) => onUpdateColophon({ note: e.target.value })}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: FAITHFUL ORIGINAL SITE DNA (READ-ONLY) + PDF-ONLY ADJUSTMENTS */}
        {activeTab === 'dna' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-[12.5px] font-semibold text-[#1A1917]">原站直出样式（100% 遵循原网页）</h3>
              <p className="text-[11px] text-[#6E6B64] mt-0.5 leading-relaxed">
                以下色彩、字体与排版规则均直接复制自原网站，不提供深浅皮肤覆盖。
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 p-2.5 bg-white border border-[#E2E0DA] rounded">
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.bgColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">原站底色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.bgColor}</div>
                </div>
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.textColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">原站字色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.textColor}</div>
                </div>
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.accentColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">原站强调色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.accentColor}</div>
                </div>
              </div>

              <div className="mt-2.5 p-2.5 bg-white border border-[#E2E0DA] rounded space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">标题字体</span>
                  <span className="font-mono text-[#1A1917] truncate" title={dna.fontFamily}>
                    {dna.fontFamily.split(',')[0].replace(/["']/g, '')}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">正文字体</span>
                  <span className="font-mono text-[#1A1917] truncate" title={dna.bodyFontFamily}>
                    {dna.bodyFontFamily.split(',')[0].replace(/["']/g, '')}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">字重 / 行高</span>
                  <span className="font-mono tabular-nums text-[#1A1917]">
                    {dna.typography.headingWeight} · LH {dna.typography.bodyLineHeight}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">原站圆角 / 对齐</span>
                  <span className="font-mono tabular-nums text-[#1A1917]">
                    {dna.borderRadius}px · {dna.typography.textAlign === 'center' ? '居中' : '左对齐'}
                  </span>
                </div>
                {dna.fontStylesheets.length > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6B64] shrink-0">Web 字体表</span>
                    <span className="font-mono tabular-nums text-[#2F6B48]">
                      已加载 {dna.fontStylesheets.length} 份
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Strictly PDF-reading adjustments */}
            <div className="pt-3 border-t border-[#E2E0DA] space-y-2.5">
              <div>
                <div className="text-[12px] font-semibold text-[#1A1917]">仅限 PDF 阅读的微创修复</div>
                <p className="text-[10.5px] text-[#6E6B64] mt-0.5">
                  仅解决网页转纸质/PDF 时的分页与比例冲突
                </p>
              </div>

              <label className="flex items-start justify-between gap-3 text-[12px] text-[#1A1917] cursor-pointer py-1">
                <div>
                  <div>防图片与卡片跨页腰斩</div>
                  <div className="text-[10.5px] text-[#6E6B64] mt-0.5">
                    锁定 break-inside: avoid 完整保护图版
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={bindingSettings.preventMediaSplit}
                  onChange={(e) =>
                    onUpdateBinding({ preventMediaSplit: e.target.checked })
                  }
                  className="accent-[#1A1917] mt-1 shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 text-[12px] text-[#1A1917] cursor-pointer py-1">
                <div>
                  <div>竖图自动成对并置</div>
                  <div className="text-[10.5px] text-[#6E6B64] mt-0.5">
                    避免单张竖向图片在横版 PDF 中孤立悬空
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={bindingSettings.pairPortraitImages}
                  onChange={(e) =>
                    onUpdateBinding({ pairPortraitImages: e.target.checked })
                  }
                  className="accent-[#1A1917] mt-1 shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 text-[12px] text-[#1A1917] cursor-pointer py-1">
                <div>
                  <div>新项目另起一页</div>
                  <div className="text-[10.5px] text-[#6E6B64] mt-0.5">
                    关闭后可将连续单图小项目自动并页排布
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={bindingSettings.forceProjectPageBreak}
                  onChange={(e) =>
                    onUpdateBinding({ forceProjectPageBreak: e.target.checked })
                  }
                  className="accent-[#1A1917] mt-1 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between text-[12px] text-[#1A1917] cursor-pointer py-1">
                <span>显示书眉（站点名与章节）</span>
                <input
                  type="checkbox"
                  checked={bindingSettings.showRunningHeader}
                  onChange={(e) =>
                    onUpdateBinding({ showRunningHeader: e.target.checked })
                  }
                  className="accent-[#1A1917]"
                />
              </label>

              <label className="flex items-center justify-between text-[12px] text-[#1A1917] cursor-pointer py-1">
                <span>显示实时页码与页脚</span>
                <input
                  type="checkbox"
                  checked={bindingSettings.showPageNumbers}
                  onChange={(e) =>
                    onUpdateBinding({ showPageNumbers: e.target.checked })
                  }
                  className="accent-[#1A1917]"
                />
              </label>
            </div>

            {/* Automatic PDF adjustments log captured from original site */}
            {snapshot.printAdjustments.length > 0 && (
              <div className="pt-3 border-t border-[#E2E0DA] space-y-2">
                <div className="text-[11px] font-semibold text-[#1A1917]">本次捕获已自动完成的 PDF 适配</div>
                <ul className="space-y-1.5 text-[11px] text-[#5C5952] leading-relaxed">
                  {snapshot.printAdjustments.map((item, idx) => (
                    <li key={idx} className="bg-white border border-[#E2E0DA] rounded px-2.5 py-1.5">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PREFLIGHT AUDIT */}
        {activeTab === 'preflight' && (
          <div className="space-y-3">
            <div className="pb-2 border-b border-[#E2E0DA]">
              <h3 className="text-[12.5px] font-semibold text-[#1A1917]">印前体检报告</h3>
              <p className="text-[11px] text-[#6E6B64] mt-0.5">
                {preflightIssues.length === 0
                  ? '全书图片分辨率、文字密度与二维码链接均已就绪。'
                  : `发现 ${warningCount} 项需关注问题，${preflightIssues.length - warningCount} 项阅读优化建议。`}
              </p>
            </div>

            {preflightIssues.length === 0 ? (
              <div className="p-4 bg-white border border-[#E2E0DA] rounded flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#2F6B48] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[12px] font-medium text-[#1A1917]">可直接导出矢量 PDF</div>
                  <div className="text-[11px] text-[#6E6B64] mt-1 leading-relaxed">
                    所有页面均沿用原站配色与字体，无跨页腰斩风险，文字与链接均可直接复制与点击。
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {preflightIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      onSelectNode({ type: issue.nodeType, id: issue.nodeId });
                      setActiveTab('page');
                    }}
                    className="w-full text-left p-3 bg-white border border-[#E2E0DA] hover:border-[#1A1917] rounded transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      {issue.severity === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#B84A27] shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-[#6E6B64] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#85827A] truncate">
                          {issue.nodeTitle}
                        </div>
                        <div className="text-[12px] font-medium text-[#1A1917] mt-0.5">
                          {issue.message}
                        </div>
                        <div className="text-[11px] text-[#6E6B64] mt-1 leading-relaxed">
                          {issue.detail}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
