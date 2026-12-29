import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { AIResultPayload, AITaskType, ResumeContent, UserSettings } from '../../types/resume';
import { runLocalAssistant } from '../../lib/localAI';
import { apiFetch } from '../../lib/storage';

interface AIAssistantPanelProps {
  content: ResumeContent;
  settings: UserSettings;
  authToken: string | null;
  initialTask?: AITaskType;
  initialText?: string;
  onApplyText: (task: AITaskType, text: string) => void;
  onLogUsage: (result: AIResultPayload) => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onClose?: () => void;
}

const TASKS: Array<{ id: AITaskType; label: string; description: string }> = [
  { id: 'summary', label: 'Professional Summary', description: 'Draft grounded 2–4 sentence bio' },
  { id: 'enhance_experience', label: 'Enhance Experience', description: 'Sharpen bullets without fabricating metrics' },
  { id: 'project_description', label: 'Project Description', description: 'Tighten technical scope & impact' },
  { id: 'skills', label: 'Skills Suggestions', description: 'Surface role-relevant skills to verify' },
  { id: 'grammar', label: 'Grammar & Clarity', description: 'Fix passive phrasing and typos' },
  { id: 'jd_analysis', label: 'Job Description Analysis', description: 'Extract priority requirements' },
  { id: 'keyword_match', label: 'Keyword Matching', description: 'Compare resume against posting' },
  { id: 'ats_recommendations', label: 'ATS Recommendations', description: 'Advisory parseability tips' },
  { id: 'review', label: 'Resume Review', description: 'Candid recruiter-style feedback' },
  { id: 'interview_questions', label: 'Interview Questions', description: 'Targeted prep from your resume' },
];

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  content,
  settings,
  authToken,
  initialTask = 'summary',
  initialText = '',
  onApplyText,
  onLogUsage,
  onUpdateSettings,
  onClose,
}) => {
  const [task, setTask] = useState<AITaskType>(initialTask);
  const [inputText, setInputText] = useState(initialText);
  const [jobDescription, setJobDescription] = useState('');
  const [targetRole, setTargetRole] = useState(content.personal.title || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIResultPayload | null>(null);
  const [editableOutput, setEditableOutput] = useState('');
  const [showConsentPrompt, setShowConsentPrompt] = useState(false);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  useEffect(() => {
    setTask(initialTask);
    if (initialText) setInputText(initialText);
  }, [initialTask, initialText]);

  const executeRun = async (forceSource?: 'local' | 'gemini', consentGranted = false) => {
    setError(null);
    setAppliedMessage(null);
    const useMode = forceSource ?? settings.aiMode;

    if (useMode === 'local') {
      const localRes = runLocalAssistant({
        task,
        resume: content,
        inputText,
        jobDescription,
        targetRole,
      });
      setResult(localRes);
      setEditableOutput(localRes.content);
      onLogUsage(localRes);
      return;
    }

    if (!consentGranted && !settings.aiConsentRemembered) {
      setShowConsentPrompt(true);
      return;
    }

    setLoading(true);
    try {
      const excerpt = {
        title: content.personal.title,
        summary: content.summary,
        experience: content.experience.slice(0, 4).map((e) => ({
          position: e.position,
          company: e.company,
          responsibilities: e.responsibilities,
          achievements: e.achievements,
        })),
        education: content.education.slice(0, 2).map((e) => ({
          degree: e.degree,
          fieldOfStudy: e.fieldOfStudy,
          institution: e.institution,
        })),
        skills: content.skills,
        projects: content.projects.slice(0, 3).map((p) => ({
          name: p.name,
          description: p.description,
          technologies: p.technologies,
        })),
      };

      const res = await apiFetch<AIResultPayload>(
        '/api/ai/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            task,
            consent: true,
            inputText,
            jobDescription,
            targetRole,
            resumeExcerpt: excerpt,
          }),
        },
        authToken
      );

      setResult(res);
      setEditableOutput(res.content);
      onLogUsage(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI service.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const canApplyDirectly = task === 'summary' || task === 'grammar' || task === 'enhance_experience';

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F172A]">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#635BFF]" />
          <h3 className="text-sm font-bold text-[#111827] dark:text-white">Hybrid AI Assistant</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => onUpdateSettings({ aiMode: 'local' })}
              className={`rounded px-2 py-1 transition-colors ${
                settings.aiMode === 'local'
                  ? 'bg-white dark:bg-slate-900 text-[#0EA5A4] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Local
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ aiMode: 'hybrid' })}
              className={`rounded px-2 py-1 transition-colors ${
                settings.aiMode === 'hybrid'
                  ? 'bg-white dark:bg-slate-900 text-[#635BFF] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Hybrid AI
            </button>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close AI panel" className="text-slate-400 hover:text-slate-900 dark:hover:text-white">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Task</label>
          <select
            value={task}
            onChange={(e) => {
              setTask(e.target.value as AITaskType);
              setResult(null);
              setError(null);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
          >
            {TASKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — {t.description}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Role</label>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. Staff Frontend Engineer"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
          />
        </div>

        {(task === 'enhance_experience' || task === 'grammar' || task === 'project_description' || task === 'summary') && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Draft / Source Text {task === 'summary' ? '(Optional)' : ''}
            </label>
            <textarea
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste the exact text you want improved. Original content stays intact until you approve."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
            />
          </div>
        )}

        {(task === 'jd_analysis' || task === 'keyword_match' || task === 'skills' || task === 'ats_recommendations' || task === 'interview_questions') && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Job Description
            </label>
            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the target job posting here for accurate matching."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
            />
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => executeRun()}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#635BFF] py-2 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-60 transition-colors"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {loading ? 'Generating…' : settings.aiMode === 'local' ? 'Run Locally (Free)' : 'Generate Suggestion'}
          </button>
          {settings.aiMode === 'hybrid' && (
            <button
              type="button"
              onClick={() => executeRun('local')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Local Only
            </button>
          )}
        </div>

        {/* Explicit Consent Dialog */}
        {showConsentPrompt && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 p-4 space-y-3">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
              <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                <strong>Consent required.</strong> ResumeCraft sends only the relevant excerpt (not your email, phone, or photo) to the server-side AI provider to generate this suggestion.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowConsentPrompt(false);
                  executeRun('gemini', true);
                }}
                className="rounded-md bg-[#635BFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5249F5]"
              >
                Allow Once
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ aiConsentRemembered: true });
                  setShowConsentPrompt(false);
                  executeRun('gemini', true);
                }}
                className="rounded-md border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#635BFF]"
              >
                Remember Choice
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConsentPrompt(false);
                  executeRun('local');
                }}
                className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:underline"
              >
                Use Local Instead
              </button>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => executeRun('local')}
              className="rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-50"
            >
              Run Deterministic Local Mode
            </button>
          </div>
        )}

        {/* Editable Output Card */}
        {result && (
          <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {result.source === 'local' ? 'Local Deterministic' : 'Gemini AI'}
                <span aria-hidden="true"> · </span>
                {result.cached ? 'Cached' : `${result.inputTokens + result.outputTokens} tokens`}
              </span>
              <span className="font-mono tabular-nums">{result.model}</span>
            </div>

            {result.note && <p className="text-[11px] text-slate-500 dark:text-slate-400">{result.note}</p>}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Review &amp; Edit Before Applying
              </label>
              <textarea
                rows={4}
                value={editableOutput}
                onChange={(e) => setEditableOutput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs leading-relaxed text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
              />
            </div>

            {canApplyDirectly && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyText(task, editableOutput);
                    setAppliedMessage('Applied to your resume.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0EA5A4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c8d8c]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply to Resume
                </button>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Discard
                </button>
              </div>
            )}

            {appliedMessage && (
              <p className="text-xs font-semibold text-[#0EA5A4]">{appliedMessage}</p>
            )}

            {result.suggestions.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {task === 'interview_questions' ? 'Practice Questions' : task === 'skills' ? 'Suggested Skills to Verify' : 'Alternatives & Notes'}
                </div>
                <ul className="mt-1.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {result.suggestions.map((s, i) => (
                    <li key={i} className="leading-relaxed">
                      • {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.missingFacts.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  Missing facts to confirm (not invented)
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {result.missingFacts.map((m, i) => (
                    <li key={i}>— {m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
