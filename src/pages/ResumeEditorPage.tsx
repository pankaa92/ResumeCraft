import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  GripVertical,
  History,
  Loader2,
  Palette,
  Redo2,
  Save,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type {
  AIResultPayload,
  AITaskType,
  BackgroundStyle,
  FontFamily,
  PhotoStyle,
  ResumeDesign,
  ResumeRecord,
  SectionKey,
  UserSettings,
} from '../types/resume';
import {
  ACCENT_SWATCHES,
  BACKGROUND_STYLE_OPTIONS,
  calculateCompletionScore,
  ensureSectionOrder,
  FONT_OPTIONS,
  PALETTE_PAIRS,
  SECTION_META,
  TEMPLATES,
  TWO_COLUMN_TEMPLATES,
} from '../lib/defaults';
import { exportResumeAsJSON, exportResumeAsPDF, exportResumePrintHTML } from '../lib/printExport';
import { SectionEditorForm } from '../components/resume/SectionEditorForm';
import { ResumeTemplateEngine } from '../components/resume/ResumeTemplateEngine';
import { AIAssistantPanel } from '../components/resume/AIAssistantPanel';
import { VersionComparePanel } from '../components/resume/VersionComparePanel';
import { downloadOriginalUploadedFile } from './ImportResumePage';

interface ResumeEditorPageProps {
  resume: ResumeRecord;
  settings: UserSettings;
  authToken: string | null;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: string;
  onUndo: () => void;
  onRedo: () => void;
  onUpdate: (next: ResumeRecord, recordHistory?: boolean) => void;
  onSaveSnapshot: () => void;
  onRestoreSnapshot: (version: number) => void;
  onLogAIUsage: (result: AIResultPayload) => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onNavigateATS: () => void;
}

export const ResumeEditorPage: React.FC<ResumeEditorPageProps> = ({
  resume,
  settings,
  authToken,
  canUndo,
  canRedo,
  saveStatus,
  onUndo,
  onRedo,
  onUpdate,
  onSaveSnapshot,
  onRestoreSnapshot,
  onLogAIUsage,
  onUpdateSettings,
  onNavigateATS,
}) => {
  const [activeSection, setActiveSection] = useState<SectionKey>('personal');
  const [workspaceTab, setWorkspaceTab] = useState<'content' | 'design' | 'versions'>('content');
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview' | 'ai'>('edit');
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [aiTrigger, setAITrigger] = useState<{ task: AITaskType; text: string }>({
    task: 'summary',
    text: '',
  });
  const [previewZoom, setPreviewZoom] = useState(0.72);
  const [showCompare, setShowCompare] = useState(false);
  const [originalDownloadError, setOriginalDownloadError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [draggedSection, setDraggedSection] = useState<SectionKey | null>(null);
  const [dragOverSection, setDragOverSection] = useState<SectionKey | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);

  const sectionOrder = useMemo(() => ensureSectionOrder(resume.sectionOrder), [resume.sectionOrder]);

  const handleExportPdf = async () => {
    setExportError(null);
    setExportingPdf(true);
    try {
      await exportResumeAsPDF(resume.design.pageSize, resume.title, printRef.current);
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'PDF export failed. Try downloading Print HTML instead.');
    } finally {
      setExportingPdf(false);
    }
  };

  const updateDesign = (partial: Partial<ResumeDesign>) => {
    onUpdate({
      ...resume,
      design: { ...resume.design, ...partial },
      updatedAt: new Date().toISOString(),
    });
  };

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    const idx = sectionOrder.indexOf(key);
    if (idx === -1) return;
    const targetIdx = idx + dir;
    if (targetIdx < 1 || targetIdx >= sectionOrder.length) return; // keep personal first
    const nextOrder = [...sectionOrder];
    const [item] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, item);
    onUpdate({ ...resume, sectionOrder: nextOrder, updatedAt: new Date().toISOString() });
  };

  const handleDropSection = (targetKey: SectionKey) => {
    if (!draggedSection || draggedSection === targetKey || draggedSection === 'personal' || targetKey === 'personal') {
      setDraggedSection(null);
      setDragOverSection(null);
      return;
    }
    const nextOrder = [...sectionOrder];
    const fromIdx = nextOrder.indexOf(draggedSection);
    const toIdx = nextOrder.indexOf(targetKey);
    if (fromIdx > 0 && toIdx > 0) {
      const [moved] = nextOrder.splice(fromIdx, 1);
      nextOrder.splice(toIdx, 0, moved);
      onUpdate({ ...resume, sectionOrder: nextOrder, updatedAt: new Date().toISOString() });
    }
    setDraggedSection(null);
    setDragOverSection(null);
  };

  const toggleSectionHidden = (key: SectionKey) => {
    if (key === 'personal') return;
    const hidden = resume.hiddenSections.includes(key)
      ? resume.hiddenSections.filter((s) => s !== key)
      : [...resume.hiddenSections, key];
    onUpdate({ ...resume, hiddenSections: hidden, updatedAt: new Date().toISOString() });
  };

  const handleQuickAI = (task: AITaskType, text = '') => {
    setAITrigger({ task, text });
    setShowAIPanel(true);
    setMobileTab('ai');
  };

  const handleApplyAIText = (task: AITaskType, text: string) => {
    if (task === 'summary' || task === 'grammar') {
      const nextContent = { ...resume.content, summary: text };
      onUpdate({
        ...resume,
        content: nextContent,
        completionScore: calculateCompletionScore(nextContent),
        updatedAt: new Date().toISOString(),
      });
    } else if (task === 'enhance_experience' && resume.content.experience.length > 0) {
      const lines = text.split('\n').map((l) => l.replace(/^[•\-\*]\s*/, '').trim()).filter(Boolean);
      const nextExp = [...resume.content.experience];
      nextExp[0] = {
        ...nextExp[0],
        responsibilities: lines[0] ?? nextExp[0].responsibilities,
        achievements: lines.length > 1 ? lines.slice(1) : nextExp[0].achievements,
      };
      const nextContent = { ...resume.content, experience: nextExp };
      onUpdate({
        ...resume,
        content: nextContent,
        completionScore: calculateCompletionScore(nextContent),
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const activeTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === resume.design.templateId) ?? TEMPLATES[0],
    [resume.design.templateId]
  );

  return (
    <div className="print-scroll-reset flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-[#F8FAFC] dark:bg-[#0B0F19]">
      {/* Editor Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <input
            type="text"
            aria-label="Resume title"
            value={resume.title}
            onChange={(e) => onUpdate({ ...resume, title: e.target.value, updatedAt: new Date().toISOString() }, false)}
            className="w-44 truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-[#111827] dark:text-white hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#635BFF] focus:outline-none sm:w-60"
          />
          <span className="hidden text-xs text-slate-500 dark:text-slate-400 lg:inline whitespace-nowrap">
            {saveStatus} · <span className="font-mono tabular-nums">{resume.completionScore}%</span> complete · v{resume.version}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Undo"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={onUndo}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Redo"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={onRedo}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowAIPanel((v) => !v)}
            className={`hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors lg:inline-flex whitespace-nowrap ${
              showAIPanel
                ? 'border-[#635BFF] bg-indigo-50 dark:bg-indigo-950/40 text-[#635BFF]'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Assistant
          </button>

          <button
            type="button"
            onClick={onNavigateATS}
            className="hidden rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 sm:inline-flex whitespace-nowrap"
          >
            ATS Check
          </button>

          <button
            type="button"
            title="Download HTML"
            onClick={() => exportResumePrintHTML(printRef.current, resume.title, resume.design.pageSize)}
            className="hidden rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 md:inline-flex"
          >
            <FileCode2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {exportingPdf ? 'Exporting…' : 'Export PDF'}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="no-print border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{exportError}</span>
          <button type="button" onClick={() => setExportError(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile Tab Switcher (dedicated single-column experience) */}
      <div className="no-print flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 lg:hidden">
        <div className="flex w-full gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {([
            ['edit', 'Edit'],
            ['preview', 'Preview'],
            ['ai', 'AI'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMobileTab(key)}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                mobileTab === key
                  ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split-Screen Workspace */}
      <div className="print-scroll-reset flex min-h-0 flex-1 overflow-hidden">
        {/* Left Section Navigation Sidebar (desktop) */}
        <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] lg:flex">
          <div className="flex border-b border-slate-200 dark:border-slate-800 p-2 text-xs font-semibold">
            {([
              ['content', 'Sections'],
              ['design', 'Design'],
              ['versions', 'History'],
            ] as const).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setWorkspaceTab(tab)}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  workspaceTab === tab
                    ? 'bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {sectionOrder.map((key, idx) => {
              const hidden = resume.hiddenSections.includes(key);
              const active = workspaceTab === 'content' && activeSection === key;
              const isDropTarget = dragOverSection === key && draggedSection !== key && key !== 'personal';
              return (
                <div
                  key={key}
                  draggable={key !== 'personal'}
                  onDragStart={() => {
                    if (key !== 'personal') setDraggedSection(key);
                  }}
                  onDragOver={(e) => {
                    if (key !== 'personal' && draggedSection && draggedSection !== key) {
                      e.preventDefault();
                      setDragOverSection(key);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverSection === key) setDragOverSection(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropSection(key);
                  }}
                  onDragEnd={() => {
                    setDraggedSection(null);
                    setDragOverSection(null);
                  }}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                    isDropTarget
                      ? 'border border-dashed border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-950/30'
                      : active
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-[#635BFF]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  } ${draggedSection === key ? 'opacity-50' : ''}`}
                >
                  {key !== 'personal' ? (
                    <span className="cursor-grab text-slate-300 dark:text-slate-600 group-hover:text-slate-500 active:cursor-grabbing" aria-hidden="true">
                      <GripVertical className="h-3 w-3" />
                    </span>
                  ) : (
                    <span className="w-3" aria-hidden="true" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceTab('content');
                      setActiveSection(key);
                    }}
                    className={`flex-1 truncate text-left text-xs font-semibold ${hidden ? 'line-through opacity-50' : ''}`}
                  >
                    {SECTION_META[key].shortLabel}
                  </button>
                  {key !== 'personal' && (
                    <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                      <button
                        type="button"
                        aria-label={`Move ${SECTION_META[key].label} up`}
                        disabled={idx <= 1}
                        onClick={() => moveSection(key, -1)}
                        className="p-0.5 hover:text-[#111827] dark:hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${SECTION_META[key].label} down`}
                        disabled={idx >= sectionOrder.length - 1}
                        onClick={() => moveSection(key, 1)}
                        className="p-0.5 hover:text-[#111827] dark:hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={hidden ? 'Show section' : 'Hide section'}
                        onClick={() => toggleSectionHidden(key)}
                        className="p-0.5 hover:text-[#111827] dark:hover:text-white"
                      >
                        {hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <p className="px-2 pt-2 text-[10px] text-slate-400">
              Drag sections to reorder them live.
            </p>
          </div>
        </aside>

        {/* Center Editing Workspace */}
        <section
          className={`no-print flex min-w-0 flex-1 flex-col overflow-y-auto bg-white dark:bg-[#0B0F19] lg:max-w-[540px] lg:border-r lg:border-slate-200 lg:dark:border-slate-800 ${
            mobileTab === 'edit' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Mobile Section & Design Switcher */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 p-3 lg:hidden">
            <button
              type="button"
              onClick={() => setWorkspaceTab('design')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                workspaceTab === 'design' ? 'bg-[#635BFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              Design
            </button>
            {sectionOrder.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setWorkspaceTab('content');
                  setActiveSection(key);
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  workspaceTab === 'content' && activeSection === key
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {SECTION_META[key].shortLabel}
              </button>
            ))}
          </div>

          <div className="p-6 space-y-6">
            {workspaceTab === 'content' && (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
                      {SECTION_META[activeSection].label}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {SECTION_META[activeSection].description}
                    </p>
                  </div>
                </div>
                <SectionEditorForm
                  section={activeSection}
                  content={resume.content}
                  onChange={(nextContent) =>
                    onUpdate({
                      ...resume,
                      content: nextContent,
                      completionScore: calculateCompletionScore(nextContent),
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  onQuickAI={handleQuickAI}
                />
              </>
            )}

            {workspaceTab === 'design' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-[#635BFF]" />
                    <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">Template &amp; Styling</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Active: {activeTemplate.name} · {activeTemplate.atsFriendly ? 'ATS-Friendly' : 'Visual Editorial'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Template ({TEMPLATES.length})
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          updateDesign({
                            templateId: tpl.id,
                            accentColor: tpl.defaultAccent,
                            secondaryColor: tpl.defaultSecondary ?? '#0F172A',
                            fontFamily: tpl.defaultFont,
                            headerAlignment: tpl.id === 'executive' || tpl.id === 'ivy-league' ? 'center' : 'left',
                            ...(tpl.id === 'modern-profile' || tpl.id === 'elegant' ? { showPhoto: true, photoStyle: 'circle' } : {}),
                            ...(tpl.id === 'stylish' ? { backgroundStyle: 'corner-wave' } : {}),
                          })
                        }
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          resume.design.templateId === tpl.id
                            ? 'border-[#635BFF] bg-indigo-50/60 dark:bg-indigo-950/40 font-bold text-[#635BFF]'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="truncate">{tpl.name}</div>
                        <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                          {tpl.atsFriendly ? 'ATS-Friendly' : 'Visual Layout'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Color Palettes</label>
                  <div className="grid grid-cols-4 gap-1.5 mb-3">
                    {PALETTE_PAIRS.map((pair) => {
                      const active = resume.design.accentColor === pair.primary && (resume.design.secondaryColor ?? '#0F172A') === pair.secondary;
                      return (
                        <button
                          key={pair.name}
                          type="button"
                          title={pair.name}
                          onClick={() => updateDesign({ accentColor: pair.primary, secondaryColor: pair.secondary })}
                          className={`flex items-center justify-center gap-1 rounded-md border p-1.5 transition-colors ${
                            active ? 'border-[#635BFF] bg-indigo-50/50 dark:bg-indigo-950/30' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: pair.primary }} />
                          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: pair.secondary }} />
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      <input
                        type="color"
                        aria-label="Primary accent color"
                        value={resume.design.accentColor}
                        onChange={(e) => updateDesign({ accentColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      Primary
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      <input
                        type="color"
                        aria-label="Secondary accent color"
                        value={resume.design.secondaryColor ?? '#0F172A'}
                        onChange={(e) => updateDesign({ secondaryColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      Secondary
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ACCENT_SWATCHES.slice(0, 6).map((sw) => (
                        <button
                          key={sw.value}
                          type="button"
                          title={sw.name}
                          aria-label={sw.name}
                          onClick={() => updateDesign({ accentColor: sw.value })}
                          className={`h-5 w-5 rounded-full border transition-transform ${
                            resume.design.accentColor === sw.value ? 'scale-110 border-[#635BFF]' : 'border-white dark:border-slate-900'
                          }`}
                          style={{ backgroundColor: sw.value }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Background Theme</label>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKGROUND_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateDesign({ backgroundStyle: opt.value as BackgroundStyle })}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          (resume.design.backgroundStyle ?? 'plain') === opt.value
                            ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-950/40 text-[#635BFF]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {TWO_COLUMN_TEMPLATES.includes(resume.design.templateId) && (
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Column Split (Main Width)</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500">
                        {resume.design.columnRatio ?? (resume.design.templateId === 'double-column' ? 62 : 66)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={58}
                      max={74}
                      value={resume.design.columnRatio ?? (resume.design.templateId === 'double-column' ? 62 : 66)}
                      onChange={(e) => updateDesign({ columnRatio: Number(e.target.value) })}
                      className="w-full accent-[#635BFF]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Font Family</label>
                    <select
                      value={resume.design.fontFamily}
                      onChange={(e) => updateDesign({ fontFamily: e.target.value as FontFamily })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label} ({f.category})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Page Size</label>
                    <select
                      value={resume.design.pageSize}
                      onChange={(e) => updateDesign({ pageSize: e.target.value as 'A4' | 'LETTER' })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="A4">A4 (210 × 297 mm)</option>
                      <option value="LETTER">US Letter (8.5 × 11 in)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Body Size</label>
                    <select
                      value={resume.design.fontSize}
                      onChange={(e) => updateDesign({ fontSize: e.target.value as ResumeDesign['fontSize'] })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="compact">Compact</option>
                      <option value="standard">Standard</option>
                      <option value="relaxed">Relaxed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Page Margins</label>
                    <select
                      value={resume.design.margin}
                      onChange={(e) => updateDesign({ margin: e.target.value as ResumeDesign['margin'] })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="narrow">Narrow</option>
                      <option value="normal">Normal</option>
                      <option value="wide">Wide</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Line Spacing</label>
                    <select
                      value={resume.design.lineSpacing}
                      onChange={(e) => updateDesign({ lineSpacing: e.target.value as ResumeDesign['lineSpacing'] })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="tight">Tight</option>
                      <option value="normal">Normal</option>
                      <option value="airy">Airy</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Section Spacing</label>
                    <select
                      value={resume.design.sectionSpacing}
                      onChange={(e) => updateDesign({ sectionSpacing: e.target.value as ResumeDesign['sectionSpacing'] })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="compact">Compact</option>
                      <option value="normal">Normal</option>
                      <option value="spacious">Spacious</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={resume.design.showPhoto}
                        onChange={(e) => updateDesign({ showPhoto: e.target.checked })}
                      />
                      Show Photo
                    </label>
                    {resume.design.showPhoto && (
                      <div className="flex gap-1 rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
                        {(['circle', 'rounded', 'square'] as PhotoStyle[]).map((style) => (
                          <button
                            key={style}
                            type="button"
                            onClick={() => updateDesign({ photoStyle: style })}
                            className={`rounded px-2 py-0.5 capitalize ${
                              (resume.design.photoStyle ?? 'rounded') === style
                                ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {style}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1 rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold">
                    {(['left', 'center'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => updateDesign({ headerAlignment: align })}
                        className={`rounded px-3 py-1 capitalize ${
                          resume.design.headerAlignment === align
                            ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => exportResumeAsJSON(resume)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Backup JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => exportResumePrintHTML(printRef.current, resume.title, resume.design.pageSize)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Download Print HTML
                  </button>
                </div>
              </div>
            )}

            {workspaceTab === 'versions' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-[#0EA5A4]" />
                    <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">Version History</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {resume.versions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowCompare((v) => !v)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {showCompare ? 'List View' : 'Compare'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSaveSnapshot}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0EA5A4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c8d8c]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Snapshot
                    </button>
                  </div>
                </div>

                {resume.originalFile && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#111827] dark:text-white">
                          Original Uploaded Document
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          {resume.originalFile.fileName} · {resume.originalFile.ext.toUpperCase()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setOriginalDownloadError(null);
                          try {
                            await downloadOriginalUploadedFile(resume.originalFile!, authToken);
                          } catch (err: unknown) {
                            setOriginalDownloadError(err instanceof Error ? err.message : 'Download failed.');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3 w-3 text-[#0EA5A4]" />
                        Download Original
                      </button>
                    </div>
                    {originalDownloadError && (
                      <div className="text-[11px] text-red-600 dark:text-red-400">
                        {originalDownloadError}
                      </div>
                    )}
                  </div>
                )}

                {showCompare && resume.versions.length > 0 ? (
                  <VersionComparePanel
                    versions={resume.versions}
                    onRestore={onRestoreSnapshot}
                  />
                ) : resume.versions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No saved snapshots yet. Save a version before tailoring this resume for a different role.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                    {resume.versions.map((snap) => (
                      <div key={`${snap.isOriginal ? 'orig' : snap.version}-${snap.savedAt}`} className="flex items-center justify-between gap-3 p-3.5">
                        <div>
                          <div className="text-xs font-bold text-[#111827] dark:text-white">
                            {snap.isOriginal ? 'Original Uploaded' : `v${snap.version}`} · {snap.label}
                          </div>
                          <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
                            {new Date(snap.savedAt).toLocaleString()}
                            {snap.isOriginal ? ' · Protected' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap.version)}
                          className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Live Resume Preview */}
        <section
          className={`print-scroll-reset flex min-w-0 flex-1 flex-col bg-slate-200/70 dark:bg-slate-950 ${
            mobileTab === 'preview' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="no-print flex items-center justify-between border-b border-slate-300/70 dark:border-slate-800 bg-white/80 dark:bg-[#0F172A]/80 px-4 py-2 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Live Preview · {resume.design.pageSize} · {activeTemplate.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono"
              >
                -
              </button>
              <span className="w-10 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {Math.round(previewZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(1.1, Number((z + 0.1).toFixed(2))))}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono"
              >
                +
              </button>
            </div>
          </div>

          <div className="print-scroll-reset flex-1 overflow-auto p-6">
            <div className="print-scroll-reset mx-auto flex justify-center">
              <div
                className="print-zoom-wrapper"
                style={{
                  transform: `scale(${previewZoom})`,
                  transformOrigin: 'top center',
                  marginBottom: `-${Math.round((1 - previewZoom) * 1000)}px`,
                }}
              >
                <div ref={printRef} className="print-only-container overflow-hidden rounded-sm shadow-xl">
                  <ResumeTemplateEngine
                    content={resume.content}
                    design={resume.design}
                    sectionOrder={sectionOrder}
                    hiddenSections={resume.hiddenSections}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Optional Docked AI Panel (Desktop) or Tab (Mobile) */}
        {(showAIPanel || mobileTab === 'ai') && (
          <aside
            className={`no-print border-l border-slate-200 dark:border-slate-800 ${
              mobileTab === 'ai' ? 'flex w-full' : 'hidden lg:flex lg:w-80 xl:w-96 shrink-0'
            }`}
          >
            <div className="w-full h-full">
              <AIAssistantPanel
                content={resume.content}
                settings={settings}
                authToken={authToken}
                initialTask={aiTrigger.task}
                initialText={aiTrigger.text}
                onApplyText={handleApplyAIText}
                onLogUsage={onLogAIUsage}
                onUpdateSettings={onUpdateSettings}
                onClose={() => {
                  setShowAIPanel(false);
                  setMobileTab('edit');
                }}
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
