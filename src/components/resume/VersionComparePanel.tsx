import React, { useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import type { ResumeVersionSnapshot } from '../../types/resume';

interface VersionComparePanelProps {
  versions: ResumeVersionSnapshot[];
  onRestore: (versionNumber: number) => void;
}

export const VersionComparePanel: React.FC<VersionComparePanelProps> = ({
  versions,
  onRestore,
}) => {
  const [leftVersion, setLeftVersion] = useState<number>(versions[versions.length - 1]?.version ?? 0);
  const [rightVersion, setRightVersion] = useState<number>(versions[0]?.version ?? 0);

  if (versions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        No saved versions yet. The original uploaded resume and each accepted enhancement round appear here.
      </div>
    );
  }

  const left = versions.find((v) => v.version === leftVersion) ?? versions[versions.length - 1];
  const right = versions.find((v) => v.version === rightVersion) ?? versions[0];

  const rows = [
    {
      label: 'Professional Summary',
      a: left.content.summary || '(empty)',
      b: right.content.summary || '(empty)',
    },
    {
      label: 'Technical Skills',
      a: left.content.skills.technical.join(', ') || '(none)',
      b: right.content.skills.technical.join(', ') || '(none)',
    },
    {
      label: 'Experience Entries',
      a: left.content.experience.map((e) => `${e.position} @ ${e.company}\n${e.responsibilities}\n${e.achievements.join('\n')}`).join('\n---\n') || '(none)',
      b: right.content.experience.map((e) => `${e.position} @ ${e.company}\n${e.responsibilities}\n${e.achievements.join('\n')}`).join('\n---\n') || '(none)',
    },
    {
      label: 'Projects',
      a: left.content.projects.map((p) => `${p.name}: ${p.description}`).join('\n') || '(none)',
      b: right.content.projects.map((p) => `${p.name}: ${p.description}`).join('\n') || '(none)',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#111827] dark:text-white">
          <History className="h-4 w-4 text-[#0EA5A4]" />
          Compare Versions
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Baseline version"
            value={left.version}
            onChange={(e) => setLeftVersion(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-medium text-[#111827] dark:text-white"
          >
            {versions.map((v) => (
              <option key={v.version} value={v.version}>
                {v.isOriginal ? 'Original' : `v${v.version}`} · {v.label}
              </option>
            ))}
          </select>
          <span className="text-slate-400">vs</span>
          <select
            aria-label="Comparison version"
            value={right.version}
            onChange={(e) => setRightVersion(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-medium text-[#111827] dark:text-white"
          >
            {versions.map((v) => (
              <option key={v.version} value={v.version}>
                {v.isOriginal ? 'Original' : `v${v.version}`} · {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        {rows.map((row) => {
          const changed = row.a !== row.b;
          return (
            <div key={row.label} className="p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#111827] dark:text-white">{row.label}</span>
                <span className={changed ? 'font-semibold text-[#635BFF]' : 'text-slate-400'}>
                  {changed ? 'Changed' : 'Identical'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-600 dark:text-slate-400">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {left.isOriginal ? 'Original Uploaded' : `v${left.version} · ${left.label}`}
                  </div>
                  {row.a}
                </div>
                <div
                  className={`rounded-lg border p-3 text-xs leading-relaxed whitespace-pre-wrap ${
                    changed
                      ? 'border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 text-[#111827] dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#635BFF]">
                    {right.isOriginal ? 'Original Uploaded' : `v${right.version} · ${right.label}`}
                  </div>
                  {row.b}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRestore(left.version)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restore {left.isOriginal ? 'Original' : `v${left.version}`}
        </button>
        {right.version !== left.version && (
          <button
            type="button"
            onClick={() => onRestore(right.version)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore {right.isOriginal ? 'Original' : `v${right.version}`}
          </button>
        )}
      </div>
    </div>
  );
};
