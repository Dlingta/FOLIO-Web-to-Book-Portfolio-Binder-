import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FilePlus2,
  FolderPlus,
  GripVertical,
  Trash2,
} from 'lucide-react';
import { BookDocument, OutlineNodeType, SelectedNode } from '../types';
import { RenderedSheet } from './BookRenderer';

interface OutlineSidebarProps {
  doc: BookDocument;
  sheets: RenderedSheet[];
  selected: SelectedNode;
  onSelect: (node: SelectedNode) => void;
  onToggleCorePage: (page: 'coverVisible' | 'aboutVisible' | 'tocVisible' | 'colophonVisible') => void;
  onToggleChapterVisible: (chapterId: string) => void;
  onToggleProjectVisible: (projectId: string) => void;
  onTogglePrintOnlyVisible: (pageId: string) => void;
  onMoveChapter: (chapterId: string, dir: -1 | 1) => void;
  onReorderChapters: (sourceId: string, targetId: string) => void;
  onMoveProject: (projectId: string, dir: -1 | 1) => void;
  onMoveProjectToChapter: (projectId: string, targetChapterId: string, beforeProjectId?: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (chapterId: string) => void;
  onAddPrintOnlyPage: (kind: 'cv' | 'cover-letter') => void;
  onDeletePrintOnlyPage: (pageId: string) => void;
}

export const OutlineSidebar: React.FC<OutlineSidebarProps> = ({
  doc,
  sheets,
  selected,
  onSelect,
  onToggleCorePage,
  onToggleChapterVisible,
  onToggleProjectVisible,
  onTogglePrintOnlyVisible,
  onMoveChapter,
  onReorderChapters,
  onMoveProject,
  onMoveProjectToChapter,
  onAddChapter,
  onDeleteChapter,
  onAddPrintOnlyPage,
  onDeletePrintOnlyPage,
}) => {
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const [showPrintOnlyPicker, setShowPrintOnlyPicker] = useState(false);
  const [dragInfo, setDragInfo] = useState<{ type: 'chapter' | 'project'; id: string } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const pageNumberFor = (type: OutlineNodeType, id?: string): number | null => {
    const match = sheets.find((s) => s.nodeType === type && (id ? s.nodeId === id : true));
    return match ? match.pageNumber : null;
  };

  const isSelected = (type: OutlineNodeType, id?: string) =>
    selected.type === type && (id ? selected.id === id : !selected.id);

  const toggleCollapse = (id: string) => {
    setCollapsedChapters((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderPageBadge = (num: number | null, visible: boolean) => (
    <span
      className={`text-[10.5px] font-mono tabular-nums shrink-0 w-5 text-right ${
        visible && num !== null ? 'text-[#6E6B64]' : 'text-[#B5B2AA]'
      }`}
    >
      {visible && num !== null ? String(num).padStart(2, '0') : '—'}
    </span>
  );

  const renderPrintOnlyList = (slot: 'about' | 'toc' | 'end') => {
    const items = doc.printOnlyPages.filter((p) => p.insertAfter === slot);
    if (items.length === 0) return null;
    return items.map((pp) => {
      const pNum = pageNumberFor('print-only', pp.id);
      const active = isSelected('print-only', pp.id);
      return (
        <div
          key={pp.id}
          onClick={() => onSelect({ type: 'print-only', id: pp.id })}
          className={`group flex items-center gap-1.5 px-2.5 py-2 cursor-pointer transition-colors rounded ${
            active
              ? 'bg-[#1A1917] text-[#FAF9F7]'
              : 'hover:bg-[#ECEAE4] text-[#1A1917]'
          } ${!pp.visible ? 'opacity-50' : ''}`}
        >
          <span className="text-[10px] font-mono shrink-0 opacity-60">纸</span>
          <span className="text-[12.5px] truncate flex-1 font-medium">{pp.title}</span>
          <button
            type="button"
            title="删除此纸面专属页"
            onClick={(e) => {
              e.stopPropagation();
              onDeletePrintOnlyPage(pp.id);
            }}
            className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition-opacity ${
              active ? 'hover:bg-white/15' : 'hover:bg-black/10'
            }`}
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            title={pp.visible ? '隐藏此页' : '显示此页'}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePrintOnlyVisible(pp.id);
            }}
            className={`p-0.5 rounded ${active ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
          >
            {pp.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          {renderPageBadge(pNum, pp.visible)}
        </div>
      );
    });
  };

  return (
    <aside className="no-print w-[260px] shrink-0 bg-[#FAF9F7] border-r border-[#E2E0DA] flex flex-col h-full select-none">
      <div className="px-4 py-3 border-b border-[#E2E0DA] flex items-center justify-between">
        <div>
          <h2 className="text-[12.5px] font-semibold text-[#1A1917] tracking-tight">书本结构大纲</h2>
          <p className="text-[11px] text-[#6E6B64] font-mono tabular-nums mt-0.5">
            Book Outline · 共 {sheets.length} 页
          </p>
        </div>
        <button
          type="button"
          onClick={onAddChapter}
          title="新建章节"
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1A1917] bg-[#EFECE6] hover:bg-[#E5E2DA] rounded transition-colors whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>章节</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-2.5 py-3 space-y-1">
        {/* Front matter */}
        <div className="px-2 pb-1 text-[10.5px] font-medium text-[#85827A] tracking-wide">
          前页与索引
        </div>

        {/* Cover */}
        <div
          onClick={() => onSelect({ type: 'cover' })}
          className={`flex items-center gap-2 px-2.5 py-2 cursor-pointer rounded transition-colors ${
            isSelected('cover')
              ? 'bg-[#1A1917] text-[#FAF9F7]'
              : 'hover:bg-[#ECEAE4] text-[#1A1917]'
          } ${!doc.coverVisible ? 'opacity-50' : ''}`}
        >
          <span className="text-[12.5px] font-medium flex-1 truncate">封面 Cover</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCorePage('coverVisible');
            }}
            title={doc.coverVisible ? '隐藏封面' : '显示封面'}
            className={`p-0.5 rounded ${isSelected('cover') ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
          >
            {doc.coverVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          {renderPageBadge(pageNumberFor('cover'), doc.coverVisible)}
        </div>

        {/* About */}
        <div
          onClick={() => onSelect({ type: 'about' })}
          className={`flex items-center gap-2 px-2.5 py-2 cursor-pointer rounded transition-colors ${
            isSelected('about')
              ? 'bg-[#1A1917] text-[#FAF9F7]'
              : 'hover:bg-[#ECEAE4] text-[#1A1917]'
          } ${!doc.aboutVisible ? 'opacity-50' : ''}`}
        >
          <span className="text-[12.5px] font-medium flex-1 truncate">关于与理念 About</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCorePage('aboutVisible');
            }}
            title={doc.aboutVisible ? '隐藏关于页' : '显示关于页'}
            className={`p-0.5 rounded ${isSelected('about') ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
          >
            {doc.aboutVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          {renderPageBadge(pageNumberFor('about'), doc.aboutVisible)}
        </div>

        {renderPrintOnlyList('about')}

        {/* TOC */}
        <div
          onClick={() => onSelect({ type: 'toc' })}
          className={`flex items-center gap-2 px-2.5 py-2 cursor-pointer rounded transition-colors ${
            isSelected('toc')
              ? 'bg-[#1A1917] text-[#FAF9F7]'
              : 'hover:bg-[#ECEAE4] text-[#1A1917]'
          } ${!doc.tocVisible ? 'opacity-50' : ''}`}
        >
          <span className="text-[12.5px] font-medium flex-1 truncate">总目录 Index</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCorePage('tocVisible');
            }}
            title={doc.tocVisible ? '隐藏总目录' : '显示总目录'}
            className={`p-0.5 rounded ${isSelected('toc') ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
          >
            {doc.tocVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          {renderPageBadge(pageNumberFor('toc'), doc.tocVisible)}
        </div>

        {renderPrintOnlyList('toc')}

        {/* Chapters & Projects */}
        <div className="pt-3 px-2 pb-1 flex items-center justify-between text-[10.5px] font-medium text-[#85827A] tracking-wide">
          <span>章节与项目 Chapters</span>
          <span className="font-mono tabular-nums">{doc.snapshot.projects.filter((p) => p.visible).length} 件</span>
        </div>

        <div className="space-y-1.5">
          {doc.snapshot.chapters.map((chapter, chIdx) => {
            const chapterProjects = doc.snapshot.projects.filter((p) => p.chapterId === chapter.id);
            const isCollapsed = Boolean(collapsedChapters[chapter.id]);
            const chActive = isSelected('chapter', chapter.id);
            const chPage = pageNumberFor('chapter', chapter.id);

            return (
              <div
                key={chapter.id}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  setDragInfo({ type: 'chapter', id: chapter.id });
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverId(`ch-${chapter.id}`);
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverId(null);
                  if (!dragInfo) return;
                  if (dragInfo.type === 'chapter' && dragInfo.id !== chapter.id) {
                    onReorderChapters(dragInfo.id, chapter.id);
                  } else if (dragInfo.type === 'project') {
                    onMoveProjectToChapter(dragInfo.id, chapter.id);
                  }
                  setDragInfo(null);
                }}
                className={`rounded transition-colors ${
                  dragOverId === `ch-${chapter.id}` ? 'ring-1 ring-[#1A1917] bg-[#EFECE6]/70' : ''
                }`}
              >
                <div
                  onClick={() => onSelect({ type: 'chapter', id: chapter.id })}
                  className={`group flex items-center gap-1 px-1.5 py-2 cursor-pointer rounded transition-colors ${
                    chActive
                      ? 'bg-[#1A1917] text-[#FAF9F7]'
                      : 'hover:bg-[#ECEAE4] text-[#1A1917]'
                  } ${!chapter.visible ? 'opacity-50' : ''}`}
                >
                  <GripVertical className="w-3 h-3 shrink-0 opacity-35 cursor-grab" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCollapse(chapter.id);
                    }}
                    className="p-0.5 shrink-0 opacity-70 hover:opacity-100"
                    aria-label="展开或折叠章节"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span className="text-[10.5px] font-mono tabular-nums opacity-65 shrink-0">
                    {String(chIdx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[12.5px] font-semibold truncate flex-1">
                    {chapter.titleZh}
                  </span>

                  <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={chIdx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveChapter(chapter.id, -1);
                      }}
                      title="上移章节"
                      className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={chIdx === doc.snapshot.chapters.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveChapter(chapter.id, 1);
                      }}
                      title="下移章节"
                      className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {doc.snapshot.chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteChapter(chapter.id);
                        }}
                        title="删除章节（项目将自动移至其他章节）"
                        className="p-0.5 rounded hover:bg-black/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleChapterVisible(chapter.id);
                    }}
                    title={chapter.visible ? '隐藏章节' : '显示章节'}
                    className={`p-0.5 rounded ${chActive ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
                  >
                    {chapter.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {renderPageBadge(chPage, chapter.visible)}
                </div>

                {!isCollapsed && (
                  <div className="mt-0.5 ml-3 pl-2 border-l border-[#E2E0DA] space-y-0.5">
                    {chapterProjects.length === 0 ? (
                      <div className="px-2 py-1.5 text-[11px] text-[#9A978F]">
                        拖入项目至此章节
                      </div>
                    ) : (
                      chapterProjects.map((proj, pIdx) => {
                        const pActive = isSelected('project', proj.id);
                        const pPage = pageNumberFor('project', proj.id);
                        return (
                          <div
                            key={proj.id}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragInfo({ type: 'project', id: proj.id });
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverId(`proj-${proj.id}`);
                            }}
                            onDragLeave={() => setDragOverId(null)}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverId(null);
                              if (dragInfo?.type === 'project' && dragInfo.id !== proj.id) {
                                onMoveProjectToChapter(dragInfo.id, chapter.id, proj.id);
                              }
                              setDragInfo(null);
                            }}
                            onClick={() => onSelect({ type: 'project', id: proj.id })}
                            className={`group flex items-center gap-1 px-2 py-1.5 cursor-pointer rounded transition-colors ${
                              pActive
                                ? 'bg-[#1A1917] text-[#FAF9F7]'
                                : 'hover:bg-[#ECEAE4] text-[#1A1917]'
                            } ${!proj.visible || !chapter.visible ? 'opacity-45' : ''} ${
                              dragOverId === `proj-${proj.id}` ? 'ring-1 ring-[#1A1917]' : ''
                            }`}
                          >
                            <GripVertical className="w-3 h-3 shrink-0 opacity-30 cursor-grab" />
                            <span className="text-[12px] truncate flex-1">{proj.title}</span>

                            <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={pIdx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveProject(proj.id, -1);
                                }}
                                title="上移项目"
                                className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10"
                              >
                                <ArrowUp className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={pIdx === chapterProjects.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveProject(proj.id, 1);
                                }}
                                title="下移项目"
                                className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10"
                              >
                                <ArrowDown className="w-2.5 h-2.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleProjectVisible(proj.id);
                              }}
                              title={proj.visible ? '隐藏此项目' : '显示此项目'}
                              className={`p-0.5 rounded ${pActive ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
                            >
                              {proj.visible ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {renderPageBadge(pPage, proj.visible && chapter.visible)}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* End matter */}
        <div className="pt-3 px-2 pb-1 text-[10.5px] font-medium text-[#85827A] tracking-wide">
          补充与封底
        </div>

        {renderPrintOnlyList('end')}

        <div
          onClick={() => onSelect({ type: 'colophon' })}
          className={`flex items-center gap-2 px-2.5 py-2 cursor-pointer rounded transition-colors ${
            isSelected('colophon')
              ? 'bg-[#1A1917] text-[#FAF9F7]'
              : 'hover:bg-[#ECEAE4] text-[#1A1917]'
          } ${!doc.colophonVisible ? 'opacity-50' : ''}`}
        >
          <span className="text-[12.5px] font-medium flex-1 truncate">封底联络 Colophon</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCorePage('colophonVisible');
            }}
            title={doc.colophonVisible ? '隐藏封底' : '显示封底'}
            className={`p-0.5 rounded ${isSelected('colophon') ? 'hover:bg-white/15' : 'hover:bg-black/10'}`}
          >
            {doc.colophonVisible ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
          </button>
          {renderPageBadge(pageNumberFor('colophon'), doc.colophonVisible)}
        </div>
      </div>

      {/* Bottom Print-Only Page Adder */}
      <div className="p-3 border-t border-[#E2E0DA] bg-[#F6F5F1] relative">
        {showPrintOnlyPicker && (
          <div className="mb-2 p-2 bg-white border border-[#E2E0DA] rounded-md shadow-sm space-y-1">
            <button
              type="button"
              onClick={() => {
                onAddPrintOnlyPage('cv');
                setShowPrintOnlyPicker(false);
              }}
              className="w-full text-left px-2.5 py-2 rounded hover:bg-[#F2F1EE] transition-colors"
            >
              <div className="text-[12px] font-medium text-[#1A1917]">一页式个人履历 (CV)</div>
              <div className="text-[10.5px] text-[#6E6B64]">补充经历、教育与参展记录</div>
            </button>
            <button
              type="button"
              onClick={() => {
                onAddPrintOnlyPage('cover-letter');
                setShowPrintOnlyPicker(false);
              }}
              className="w-full text-left px-2.5 py-2 rounded hover:bg-[#F2F1EE] transition-colors"
            >
              <div className="text-[12px] font-medium text-[#1A1917]">投递致信 / 自述 (Cover Letter)</div>
              <div className="text-[10.5px] text-[#6E6B64]">面向特定机构或岗位的开篇说明</div>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowPrintOnlyPicker((v) => !v)}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-[12px] font-medium text-[#1A1917] bg-white border border-[#DCDAD3] hover:bg-[#F2F1EE] rounded transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
          <span>添加纸面专属页</span>
        </button>
      </div>
    </aside>
  );
};
