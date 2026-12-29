import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { ResumeRecord, TemplateId } from '../types/resume';
import { createDefaultDesign, createSampleContent, DEFAULT_SECTION_ORDER, TEMPLATES } from '../lib/defaults';
import { ResumeTemplateEngine } from '../components/resume/ResumeTemplateEngine';

interface TemplateGalleryPageProps {
  activeResume: ResumeRecord | null;
  onApplyTemplate: (templateId: TemplateId) => void;
  onStartWithTemplate: (templateId: TemplateId) => void;
}

export const TemplateGalleryPage: React.FC<TemplateGalleryPageProps> = ({
  activeResume,
  onApplyTemplate,
  onStartWithTemplate,
}) => {
  const [filter, setFilter] = useState<'all' | 'ats' | 'two-column'>('all');
  const previewContent = useMemo(
    () => (activeResume && activeResume.content.personal.fullName.trim() ? activeResume.content : createSampleContent()),
    [activeResume]
  );

  const twoColIds = ['creative', 'modern-profile', 'double-column', 'elegant'];
  const visibleTemplates =
    filter === 'ats'
      ? TEMPLATES.filter((t) => t.atsFriendly)
      : filter === 'two-column'
      ? TEMPLATES.filter((t) => twoColIds.includes(t.id))
      : TEMPLATES;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            Template Gallery
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            All {TEMPLATES.length} templates share one live layout engine and preview your real resume content immediately.
          </p>
        </div>

        <div className="flex gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'all' ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All ({TEMPLATES.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ats')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'ats' ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            ATS-Friendly ({TEMPLATES.filter((t) => t.atsFriendly).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('two-column')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'two-column' ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Two-Column ({TEMPLATES.filter((t) => twoColIds.includes(t.id)).length})
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleTemplates.map((tpl) => {
          const isCurrent = activeResume?.design.templateId === tpl.id;
          const design = createDefaultDesign(tpl.id);
          return (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]"
            >
              <div className="h-64 overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-3">
                <div className="mx-auto h-full w-full overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                  <div className="origin-top-left scale-[0.42]" style={{ width: '210mm', height: '297mm' }}>
                    <ResumeTemplateEngine
                      content={previewContent}
                      design={{
                        ...design,
                        showPhoto:
                          (tpl.id === 'creative' || tpl.id === 'modern-profile' || tpl.id === 'double-column' || tpl.id === 'elegant') &&
                          Boolean(previewContent.personal.photoUrl),
                      }}
                      sectionOrder={activeResume?.sectionOrder ?? DEFAULT_SECTION_ORDER}
                      hiddenSections={activeResume?.hiddenSections ?? []}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{tpl.category}</span>
                    <span className={tpl.atsFriendly ? 'font-semibold text-[#0EA5A4]' : 'font-medium text-amber-600 dark:text-amber-400'}>
                      {tpl.atsFriendly ? 'ATS-Friendly' : 'Visual Editorial'}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#111827] dark:text-white">{tpl.name}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{tpl.description}</p>
                  <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                    Recommended: {tpl.recommendedFor}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  {activeResume ? (
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl.id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-[#0EA5A4] text-white'
                          : 'bg-[#635BFF] text-white hover:bg-[#5249F5]'
                      }`}
                    >
                      {isCurrent ? <Check className="h-3.5 w-3.5" /> : null}
                      {isCurrent ? 'Active Template' : 'Apply to Active'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onStartWithTemplate(tpl.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 ${
                      activeResume ? '' : 'flex-1'
                    }`}
                  >
                    New
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
