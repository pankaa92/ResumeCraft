import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { ResumeRecord, SectionKey, TemplateId } from '../types/resume';
import { calculateCompletionScore, DEFAULT_SECTION_ORDER, SECTION_META, TEMPLATES } from '../lib/defaults';
import { SectionEditorForm } from '../components/resume/SectionEditorForm';

interface ResumeWizardPageProps {
  resume: ResumeRecord;
  onUpdate: (next: ResumeRecord) => void;
  onFinishToEditor: () => void;
  onCancel: () => void;
}

export const ResumeWizardPage: React.FC<ResumeWizardPageProps> = ({
  resume,
  onUpdate,
  onFinishToEditor,
  onCancel,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const steps: Array<'template' | SectionKey> = ['template', ...DEFAULT_SECTION_ORDER];
  const current = steps[stepIdx];
  const progress = Math.round(((stepIdx + 1) / steps.length) * 100);

  const selectTemplate = (templateId: TemplateId) => {
    const meta = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
    onUpdate({
      ...resume,
      design: {
        ...resume.design,
        templateId,
        accentColor: meta.defaultAccent,
        secondaryColor: meta.defaultSecondary ?? '#0F172A',
        fontFamily: meta.defaultFont,
        headerAlignment: templateId === 'executive' || templateId === 'ivy-league' ? 'center' : 'left',
        showPhoto:
          templateId === 'modern-profile' || templateId === 'elegant'
            ? true
            : resume.design.showPhoto,
        photoStyle:
          templateId === 'modern-profile' || templateId === 'elegant'
            ? 'circle'
            : resume.design.photoStyle,
        backgroundStyle: templateId === 'stylish' ? 'corner-wave' : 'plain',
        columnRatio: templateId === 'double-column' ? 62 : 66,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#635BFF]">
            Step {stepIdx + 1} of {steps.length} · <span className="font-mono tabular-nums">{progress}%</span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            {current === 'template' ? 'Choose your starting template' : SECTION_META[current].label}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {current === 'template'
              ? 'You can switch templates anytime inside the live editor without losing any data.'
              : `${SECTION_META[current].description}${SECTION_META[current].required ? ' (Required)' : ' (Optional — skip if not needed)'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onFinishToEditor}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Open Split Editor
        </button>
      </div>

      {/* Progress Track */}
      <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full bg-[#635BFF] transition-all" style={{ width: `${progress}%` }} />
      </div>

      {/* Quick Step Selector */}
      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-2">
        {steps.map((s, i) => {
          const active = i === stepIdx;
          const label = s === 'template' ? 'Template' : SECTION_META[s].shortLabel;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStepIdx(i)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Main Step Card */}
      <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
        {current === 'template' ? (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Resume Title
              </label>
              <input
                type="text"
                value={resume.title}
                onChange={(e) => onUpdate({ ...resume, title: e.target.value, updatedAt: new Date().toISOString() })}
                placeholder="e.g. Product Manager Resume 2026"
                className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TEMPLATES.map((tpl) => {
                const selected = resume.design.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => selectTemplate(tpl.id)}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#635BFF] bg-indigo-50/40 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#111827] dark:text-white">{tpl.name}</span>
                      {selected && <Check className="h-4 w-4 text-[#635BFF]" />}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {tpl.category} · {tpl.atsFriendly ? 'ATS-Friendly' : 'Editorial Split'}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{tpl.tagline}</p>
                    <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tpl.defaultAccent }} />
                      <span>{tpl.defaultFont}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <SectionEditorForm
            section={current}
            content={resume.content}
            onChange={(nextContent) =>
              onUpdate({
                ...resume,
                content: nextContent,
                completionScore: calculateCompletionScore(nextContent),
                updatedAt: new Date().toISOString(),
              })
            }
          />
        )}
      </div>

      {/* Navigation Footer */}
      <div className="mt-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => (stepIdx === 0 ? onCancel() : setStepIdx(stepIdx - 1))}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {stepIdx === 0 ? 'Dashboard' : 'Previous'}
        </button>

        <div className="flex items-center gap-3">
          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx(stepIdx + 1)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249F5]"
            >
              Next Section
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinishToEditor}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0EA5A4] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0c8d8c]"
            >
              Finish &amp; Open Editor
              <Check className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
