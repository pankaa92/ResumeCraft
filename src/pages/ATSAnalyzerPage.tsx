import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSearch, Sparkles } from 'lucide-react';
import type { JobAnalysisRecord, ResumeRecord } from '../types/resume';
import { analyzeResumeATS } from '../lib/atsAnalyzer';
import { createId } from '../lib/defaults';

interface ATSAnalyzerPageProps {
  resumes: ResumeRecord[];
  activeResumeId: string | null;
  history: JobAnalysisRecord[];
  onSaveAnalysis: (record: JobAnalysisRecord) => void;
  onOpenEditor: (resumeId: string) => void;
}

export const ATSAnalyzerPage: React.FC<ATSAnalyzerPageProps> = ({
  resumes,
  activeResumeId,
  history,
  onSaveAnalysis,
  onOpenEditor,
}) => {
  const [selectedResumeId, setSelectedResumeId] = useState<string>(activeResumeId ?? resumes[0]?.id ?? '');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedResume = useMemo(
    () => resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null,
    [resumes, selectedResumeId]
  );

  const report = useMemo(() => {
    if (!selectedResume) return null;
    return analyzeResumeATS(
      selectedResume.content,
      selectedResume.design,
      selectedResume.sectionOrder,
      selectedResume.hiddenSections,
      jobDescription
    );
  }, [selectedResume, jobDescription]);

  const handleSave = () => {
    if (!selectedResume || !report || jobDescription.trim().length < 15) return;
    onSaveAnalysis({
      id: createId('ats'),
      userId: selectedResume.userId,
      resumeId: selectedResume.id,
      jobTitle: jobTitle.trim() || 'Target Role',
      company: company.trim() || 'Company',
      jobDescription,
      advisoryScore: report.overallScore,
      result: report,
      createdAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  if (!selectedResume || !report) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <FileSearch className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="mt-4 text-xl font-bold text-[#111827] dark:text-white">No resume available to analyze</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Create a resume first from the Dashboard or Guided Wizard to run deterministic ATS analysis.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            ATS Analyzer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Deterministic, privacy-first resume audit. Runs locally with zero AI token usage.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenEditor(selectedResume.id)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Open in Editor
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Input Panel */}
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 lg:col-span-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Resume
            </label>
            <select
              value={selectedResume.id}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Job Title (Optional)
              </label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Senior Frontend Engineer"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Company (Optional)
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Acme Corp"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Target Job Description
            </label>
            <textarea
              rows={9}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job posting here to match keywords and surface honest gaps..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm leading-relaxed text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={jobDescription.trim().length < 15}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Save Analysis Snapshot
            </button>
            {savedNotice && (
              <span className="text-xs font-semibold text-[#0EA5A4]">Saved to history</span>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {report.disclaimer}
          </div>
        </div>

        {/* Right Analysis Results */}
        <div className="space-y-6 lg:col-span-7">
          {/* Advisory Score Summary */}
          <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Overall Advisory Readability &amp; Match
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-extrabold tabular-nums text-[#111827] dark:text-white">
                  {report.overallScore}
                </span>
                <span className="font-mono text-sm text-slate-500">/ 100</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                Advisory benchmark only · Does not guarantee ATS selection or interviews.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>
                <div className="text-slate-500">Words</div>
                <div className="font-mono font-bold tabular-nums text-[#111827] dark:text-white">
                  {report.readabilityStats.wordCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Bullets</div>
                <div className="font-mono font-bold tabular-nums text-[#111827] dark:text-white">
                  {report.readabilityStats.bulletCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Quantified</div>
                <div className="font-mono font-bold tabular-nums text-[#0EA5A4]">
                  {report.readabilityStats.quantifiedBulletCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Passive phrases</div>
                <div className="font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {report.readabilityStats.weakVerbCount}
                </div>
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">Category-wise Results</h2>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {report.categories.map((cat) => (
                <div key={cat.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#111827] dark:text-white">{cat.label}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {cat.score}/{cat.maxScore} · {cat.status === 'strong' ? 'Strong' : cat.status === 'fair' ? 'Fair' : 'Needs work'}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round((cat.score / cat.maxScore) * 100)}%`,
                        backgroundColor:
                          cat.status === 'strong' ? '#0EA5A4' : cat.status === 'fair' ? '#635BFF' : '#D97706',
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{cat.findings.join(' ')}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Keywords */}
          {(report.matchedKeywords.length > 0 || report.missingKeywords.length > 0) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0EA5A4]">
                  <CheckCircle2 className="h-4 w-4" />
                  Matched Keywords ({report.matchedKeywords.length})
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {report.matchedKeywords.length > 0 ? report.matchedKeywords.join(' · ') : 'No exact keyword matches yet.'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-4 w-4" />
                  Missing Keywords ({report.missingKeywords.length})
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {report.missingKeywords.length > 0
                    ? report.missingKeywords.join(' · ')
                    : 'All extracted posting terms appear in your resume.'}
                </p>
              </div>
            </div>
          )}

          {/* Actionable Recommendations */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">Actionable Recommendations</h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {report.recommendations.map((rec, i) => (
                <li key={i}>• {rec}</li>
              ))}
            </ul>
          </div>

          {/* Saved History */}
          {history.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
              <h2 className="text-sm font-bold text-[#111827] dark:text-white">Recent Saved Analyses</h2>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {history.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <span className="font-semibold text-[#111827] dark:text-white">{item.jobTitle}</span>
                      <span className="text-slate-500"> · {item.company}</span>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-[#635BFF]">
                      {item.advisoryScore}/100
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
