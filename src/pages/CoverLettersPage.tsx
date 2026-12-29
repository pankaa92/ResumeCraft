import React, { useState } from 'react';
import { Download, Loader2, Save, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import type { AIResultPayload, CoverLetterRecord, ResumeRecord, UserSettings } from '../types/resume';
import { createId } from '../lib/defaults';
import { runLocalAssistant } from '../lib/localAI';
import { apiFetch } from '../lib/storage';
import { exportCoverLetterAsText } from '../lib/printExport';

interface CoverLettersPageProps {
  resumes: ResumeRecord[];
  coverLetters: CoverLetterRecord[];
  settings: UserSettings;
  authToken: string | null;
  onSaveLetter: (letter: CoverLetterRecord) => void;
  onDeleteLetter: (id: string) => void;
  onLogAIUsage: (res: AIResultPayload) => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
}

export const CoverLettersPage: React.FC<CoverLettersPageProps> = ({
  resumes,
  coverLetters,
  settings,
  authToken,
  onSaveLetter,
  onDeleteLetter,
  onLogAIUsage,
  onUpdateSettings,
}) => {
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? '');
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [tone, setTone] = useState<CoverLetterRecord['tone']>('professional');
  const [jobDescription, setJobDescription] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingFacts, setMissingFacts] = useState<string[]>([]);
  const [showConsent, setShowConsent] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedResume = resumes.find((r) => r.id === resumeId) ?? resumes[0] ?? null;

  const generate = async (forceSource?: 'local' | 'gemini', consentGranted = false) => {
    if (!selectedResume) return;
    setError(null);
    setMissingFacts([]);
    const useMode = forceSource ?? settings.aiMode;

    if (useMode === 'local') {
      const res = runLocalAssistant({
        task: 'cover_letter',
        resume: selectedResume.content,
        jobDescription,
        targetRole: roleTitle || selectedResume.content.personal.title,
        company,
        tone,
      });
      setBody(res.content);
      setMissingFacts(res.missingFacts);
      onLogAIUsage(res);
      return;
    }

    if (!consentGranted && !settings.aiConsentRemembered) {
      setShowConsent(true);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<AIResultPayload>(
        '/api/ai/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            task: 'cover_letter',
            consent: true,
            jobDescription,
            targetRole: roleTitle || selectedResume.content.personal.title,
            company,
            tone,
            resumeExcerpt: {
              fullName: selectedResume.content.personal.fullName,
              title: selectedResume.content.personal.title,
              summary: selectedResume.content.summary,
              experience: selectedResume.content.experience.slice(0, 3),
              skills: selectedResume.content.skills,
              education: selectedResume.content.education.slice(0, 1),
            },
          }),
        },
        authToken
      );
      setBody(res.content);
      setMissingFacts(res.missingFacts);
      onLogAIUsage(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate cover letter right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!body.trim()) return;
    const now = new Date().toISOString();
    onSaveLetter({
      id: createId('cl'),
      userId: selectedResume?.userId ?? null,
      resumeId: selectedResume?.id ?? null,
      title: `${roleTitle || 'Cover Letter'}${company ? ` — ${company}` : ''}`,
      company,
      roleTitle,
      recipientName,
      jobDescription,
      body,
      tone,
      createdAt: now,
      updatedAt: now,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
          Cover Letter Generator
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Draft tailored, fact-grounded cover letters from your existing resume and target job description.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 lg:col-span-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Source Resume</label>
            <select
              value={selectedResume?.id ?? ''}
              onChange={(e) => setResumeId(e.target.value)}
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
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Company</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Stripe"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Role Title</label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Product Engineer"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hiring Manager (Optional)</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Hiring Team"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as CoverLetterRecord['tone'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
              >
                <option value="professional">Professional</option>
                <option value="confident">Confident</option>
                <option value="concise">Concise</option>
                <option value="warm">Warm</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Job Description</label>
            <textarea
              rows={5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job posting so the draft highlights relevant verified experience..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!selectedResume || loading}
              onClick={() => generate()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#635BFF] py-2.5 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {settings.aiMode === 'local' ? 'Draft Locally' : 'Generate Cover Letter'}
            </button>
            {settings.aiMode === 'hybrid' && (
              <button
                type="button"
                disabled={!selectedResume}
                onClick={() => generate('local')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Local Draft
              </button>
            )}
          </div>

          {showConsent && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
                <span>Send a trimmed resume excerpt to the server AI provider to draft this letter?</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowConsent(false);
                    generate('gemini', true);
                  }}
                  className="rounded-md bg-[#635BFF] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Allow Once
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ aiConsentRemembered: true });
                    setShowConsent(false);
                    generate('gemini', true);
                  }}
                  className="rounded-md border border-indigo-300 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#635BFF]"
                >
                  Remember
                </button>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        {/* Editable Preview */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-sm font-bold text-[#111827] dark:text-white">Editable Cover Letter</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!body.trim()}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savedNotice ? 'Saved!' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={!body.trim()}
                  onClick={() => exportCoverLetterAsText(`${roleTitle || 'cover-letter'}-${company || 'company'}`, body)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] dark:bg-white px-3 py-1.5 text-xs font-semibold text-white dark:text-[#111827] hover:bg-slate-800 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>

            <textarea
              rows={15}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Click Generate Cover Letter (or Local Draft) to compose a grounded letter here, then customize freely."
              className="mt-4 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 text-sm leading-relaxed text-[#111827] dark:text-slate-100 focus:border-[#635BFF] focus:outline-none"
            />

            {missingFacts.length > 0 && (
              <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
                <strong className="text-amber-700 dark:text-amber-400">Personalize these placeholders:</strong>{' '}
                {missingFacts.join(' · ')}
              </div>
            )}
          </div>

          {coverLetters.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
              <h2 className="text-sm font-bold text-[#111827] dark:text-white">Saved Cover Letters</h2>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {coverLetters.map((cl) => (
                  <div key={cl.id} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCompany(cl.company);
                        setRoleTitle(cl.roleTitle);
                        setRecipientName(cl.recipientName);
                        setJobDescription(cl.jobDescription);
                        setBody(cl.body);
                        setTone(cl.tone);
                      }}
                      className="text-left"
                    >
                      <div className="text-xs font-bold text-[#111827] dark:text-white hover:text-[#635BFF]">{cl.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {cl.tone} · {new Date(cl.updatedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete cover letter"
                      onClick={() => onDeleteLetter(cl.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
