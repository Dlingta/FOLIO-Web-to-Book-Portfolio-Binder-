import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  Plus,
  Star,
  Unlock,
} from 'lucide-react';
import {
  BookDocument,
  Chapter,
  GlobalBindingSettings,
  PaperOverride,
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
          borderRadius: dna.borderRadius,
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
            装帧设定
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
        {/* TAB 1: CURRENT PAGE MICRO-CONTROLS */}
        {activeTab === 'page' && (
          <>
            {selected.type === 'cover' && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">封面信息微调</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">保留原站视觉语言，微调纸面主副题</p>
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
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">每行分段将自动映射为纸面自然段落</p>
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
                    目录页码与结构实时联动，继承原站字体与强调色，无需手动校对页码。
                  </p>
                </div>
                <div className="text-[12px] text-[#57544D] leading-relaxed bg-[#F2F1EE] p-3 rounded">
                  在左侧大纲中调整章节顺序、隐藏特定项目或切换画幅（16:9 / A4）后，总目录页码会自动重新计算并保持 100% 同步。
                </div>
              </div>
            )}

            {selected.type === 'chapter' && selectedChapter && (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-[#E2E0DA]">
                  <h3 className="text-[12.5px] font-semibold text-[#1A1917]">章节扉页设定</h3>
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">高留白章节分隔页，建立全书阅读节奏</p>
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
                    克制微创适配，保持原站气质不走形
                  </p>
                </div>

                {/* Layout mode atomic switch */}
                <div>
                  <label className={labelCls}>局部版式适配模式</label>
                  <div className="space-y-1.5">
                    {(
                      [
                        {
                          mode: 'original-flow',
                          title: '尊重原比例流式',
                          desc: '保留原图纵横比与竖图成对并置',
                        },
                        {
                          mode: 'hero-bleed',
                          title: '首图满出血装裱',
                          desc: '主视觉满幅出血，辅以简洁注记',
                        },
                        {
                          mode: 'equal-height-grid',
                          title: '多图等高并置（防腰斩）',
                          desc: '锁定等高横排，适合系列作品对照',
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

                {/* Chapter assignment */}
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

                {/* Metadata fields */}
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
                    <label className={labelCls}>英文副标题</label>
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
                        placeholder="上海 · 320m²"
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
                    <label className={labelCls}>项目概述（Summary）</label>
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
                    <label className={labelCls}>补充说明段落</label>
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
                    <span className="text-[10px] text-[#85827A]">点击星标设为主图</span>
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
                              {m.type === 'video' ? '动态定格' : `比例 ${m.aspectRatio.toFixed(2)}`}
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
                            title={m.hidden ? '显示此图版' : '隐藏此多余装饰图'}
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

                  {/* Quick add image URL */}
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
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">仅在纸质/PDF 版本出现的补充内容</p>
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
                  <p className="text-[11px] text-[#6E6B64] mt-0.5">修改网址后二维码将实时矢量重绘</p>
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
                  <label className={labelCls}>所在城市 / 工作室地址</label>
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

        {/* TAB 2: GLOBAL BINDING & DESIGN DNA */}
        {activeTab === 'dna' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[12.5px] font-semibold text-[#1A1917]">原站 Design DNA</h3>
                <span className="text-[11px] font-mono text-[#6E6B64]">
                  {dna.themeMode === 'dark' ? '深色原站' : '浅色原站'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 p-2.5 bg-white border border-[#E2E0DA] rounded">
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.bgColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">底色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.bgColor}</div>
                </div>
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.textColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">主字色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.textColor}</div>
                </div>
                <div>
                  <div
                    className="h-6 rounded-xs border border-black/10"
                    style={{ backgroundColor: dna.accentColor }}
                  />
                  <div className="mt-1 text-[10px] text-[#6E6B64]">强调色</div>
                  <div className="text-[10px] font-mono text-[#1A1917]">{dna.accentColor}</div>
                </div>
              </div>

              <div className="mt-2.5 p-2.5 bg-white border border-[#E2E0DA] rounded space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">原站圆角</span>
                  <span className="font-mono tabular-nums text-[#1A1917]">{dna.borderRadius}px</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6B64] shrink-0">提取字体</span>
                  <span className="font-mono text-[#1A1917] truncate" title={dna.fontFamily}>
                    {dna.fontFamily.split(',')[0].replace(/["']/g, '')}
                  </span>
                </div>
              </div>
            </div>

            {/* Lock Toggle */}
            <div className="pt-3 border-t border-[#E2E0DA]">
              <button
                type="button"
                onClick={() =>
                  onUpdateBinding({ followOriginalDNA: !bindingSettings.followOriginalDNA })
                }
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded border text-left transition-colors ${
                  bindingSettings.followOriginalDNA
                    ? 'bg-[#1A1917] text-[#FAF9F7] border-[#1A1917]'
                    : 'bg-white text-[#1A1917] border-[#DCDAD3] hover:bg-[#F2F1EE]'
                }`}
              >
                <div>
                  <div className="text-[12px] font-medium">100% 跟随原站 DNA</div>
                  <div
                    className={`text-[10.5px] mt-0.5 ${
                      bindingSettings.followOriginalDNA ? 'text-[#C8C5BC]' : 'text-[#6E6B64]'
                    }`}
                  >
                    {bindingSettings.followOriginalDNA
                      ? '已锁定，绝对保留原站色彩与圆角'
                      : '已解锁，允许轻度纸基与圆角微调'}
                  </div>
                </div>
                {bindingSettings.followOriginalDNA ? (
                  <Lock className="w-4 h-4 shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 shrink-0" />
                )}
              </button>
            </div>

            {/* Overrides when unlocked */}
            {!bindingSettings.followOriginalDNA && (
              <div className="space-y-4 pt-1">
                <div>
                  <label className={labelCls}>纸基深浅覆盖</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'original', label: '跟随原站' },
                        { id: 'warm-paper', label: '暖宣纸白' },
                        { id: 'pure-white', label: '画册纯白' },
                        { id: 'obsidian', label: '暗炭黑底' },
                      ] as Array<{ id: PaperOverride; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateBinding({ paperOverride: opt.id })}
                        className={`py-1.5 px-2 text-[11.5px] rounded border transition-colors ${
                          bindingSettings.paperOverride === opt.id
                            ? 'bg-[#1A1917] text-white border-[#1A1917]'
                            : 'bg-white text-[#1A1917] border-[#DCDAD3] hover:bg-[#F2F1EE]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-medium text-[#6E6B64]">继承原站圆角</label>
                    <input
                      type="checkbox"
                      checked={bindingSettings.inheritRadius}
                      onChange={(e) =>
                        onUpdateBinding({ inheritRadius: e.target.checked })
                      }
                      className="accent-[#1A1917]"
                    />
                  </div>
                  {!bindingSettings.inheritRadius && (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={bindingSettings.radiusOverride}
                        onChange={(e) =>
                          onUpdateBinding({ radiusOverride: Number(e.target.value) })
                        }
                        className="flex-1 accent-[#1A1917]"
                      />
                      <span className="text-[11px] font-mono tabular-nums w-9 text-right">
                        {bindingSettings.radiusOverride}px
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Editorial Chrome Switches */}
            <div className="pt-3 border-t border-[#E2E0DA] space-y-2.5">
              <div className="text-[11px] font-semibold text-[#1A1917]">书页秩序与装帧开关</div>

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

              <label className="flex items-start justify-between gap-3 text-[12px] text-[#1A1917] cursor-pointer py-1">
                <div>
                  <div>新项目强制另起一页</div>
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
            </div>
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
                    所有页面均无跨页腰斩风险，图片资源完整，色彩与字体已锁定为原生打印输出。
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
