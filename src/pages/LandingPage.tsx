import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown, FileText, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { AppRoute, TemplateId } from '../types/resume';
import {
  createDefaultDesign,
  createSampleContent,
  DEFAULT_SECTION_ORDER,
  EDITORIAL_REVIEW_URL,
  HERO_DESK_URL,
  TEMPLATES,
} from '../lib/defaults';
import { ResumeTemplateEngine } from '../components/resume/ResumeTemplateEngine';
import { PWAInstallButton } from '../components/PWAInstall';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute) => void;
  onStartResume: (templateId?: TemplateId) => void;
  hasExistingResumes: boolean;
}

const FAQS = [
  {
    q: 'Do I have to create an account to build a resume?',
    a: 'No. You can create, edit, customize, analyze, and export resumes immediately as a guest using your browser’s local storage. Registration is optional and only needed when you want cloud synchronization across devices.',
  },
  {
    q: 'Does ResumeCraft AI work if external AI providers are unavailable?',
    a: `Yes. Every core workflow—including the wizard, split editor, live preview, ${TEMPLATES.length} templates, PDF export, and ATS analyzer—runs deterministically with zero external API calls. When you enable Hybrid AI mode and grant consent, server-side Gemini calls enhance drafting and review while caching repeated outputs.`,
  },
  {
    q: 'Will the AI invent employers, degrees, or metrics?',
    a: 'No. Our orchestration layer enforces strict grounding rules: it works exclusively with facts you supply and explicitly lists missing facts to confirm instead of fabricating achievements.',
  },
  {
    q: 'Which templates are best for Applicant Tracking Systems (ATS)?',
    a: 'Minimal ATS, Corporate, Fresher, Executive, Developer, Timeline, and Ivy League use single-column linear structures designed for clean parsing. Creative, Modern Profile, Double Column, Elegant, and Stylish use visual editorial layouts best suited for direct recruiter outreach.',
  },
  {
    q: 'How are A4 and US Letter PDFs generated?',
    a: 'Clicking Export PDF renders a crisp, direct-download A4 (210mm × 297mm) or US Letter (8.5in × 11in) PDF file right in your browser with automatic multi-page pagination. A Print / Save HTML option is also available whenever you want native browser print-to-PDF vector text.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
  onStartResume,
  hasExistingResumes,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('minimal-ats');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const sampleContent = React.useMemo(() => createSampleContent(), []);
  const previewDesign = React.useMemo(() => createDefaultDesign(selectedTemplate), [selectedTemplate]);
  const activeTemplateMeta = TEMPLATES.find((t) => t.id === selectedTemplate) ?? TEMPLATES[0];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827] dark:bg-[#0B0F19] dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F8FAFC]/90 dark:bg-[#0B0F19]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-lg font-extrabold tracking-tight text-[#111827] dark:text-white whitespace-nowrap shrink-0"
          >
            ResumeCraft AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#templates" className="hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Templates
            </a>
            <a href="#how-it-works" className="hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Plans
            </a>
            <a href="#faq" className="hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(hasExistingResumes ? 'dashboard' : 'wizard')}
              className="rounded-lg bg-[#635BFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5249F5] transition-colors whitespace-nowrap shrink-0"
            >
              {hasExistingResumes ? 'Open Dashboard' : 'Create Resume'}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-[#0EA5A4]">
                Guest-first builder · Local storage or cloud sync · A4 &amp; US Letter PDF
              </p>
              <h1 className="mt-4 text-[clamp(2.35rem,4.5vw,3.75rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111827] dark:text-white">
                Build Your Career. One Resume at a Time.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Draft, format, and analyze job-ready resumes without forced sign-ups. Switch across {TEMPLATES.length} customizable templates in real time, run deterministic ATS checks offline, and invoke fact-grounded AI writing only when you consent.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onStartResume('minimal-ats')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#5249F5] transition-colors whitespace-nowrap shrink-0"
                >
                  Create Resume Free
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  View Dashboard
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>No mandatory registration</span>
                <span aria-hidden="true">·</span>
                <span>{TEMPLATES.length} dynamic templates</span>
                <span aria-hidden="true">·</span>
                <span>Vector selectable PDF</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <img
                  src={HERO_DESK_URL}
                  alt="Printed minimalist resume sheets resting on a calm stone desk in natural daylight"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width workspace utility bar below hero split */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-6">
            <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="font-medium hover:text-[#635BFF] transition-colors whitespace-nowrap shrink-0"
              >
                Browse {TEMPLATES.length} Templates
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ats')}
                className="font-medium hover:text-[#635BFF] transition-colors whitespace-nowrap shrink-0"
              >
                Open ATS Analyzer
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cover-letters')}
                className="font-medium hover:text-[#635BFF] transition-colors whitespace-nowrap shrink-0"
              >
                Cover Letter Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="font-medium hover:text-[#635BFF] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In / Cloud Sync
              </button>
            </div>
            <div className="flex items-center gap-3">
              <PWAInstallButton />
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              </button>
            </div>
          </div>
        </section>

        {/* Interactive Template Preview Showcase */}
        <section id="templates" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#635BFF]">Template Gallery</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white">
                  One content model. {TEMPLATES.length} tailored layouts.
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Switch templates instantly without retyping or losing optional sections. Every layout supports multi-page pagination, custom accent palettes, spacing controls, and exact A4 or US Letter export.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartResume(selectedTemplate)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#111827] dark:bg-white px-5 py-2.5 text-sm font-semibold text-white dark:text-[#111827] hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Use {activeTemplateMeta.name}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 flex flex-wrap gap-2">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedTemplate === tpl.id
                      ? 'bg-[#635BFF] text-white'
                      : 'border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  {tpl.name}
                </button>
              ))}
            </div>

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/60 p-6 lg:col-span-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{activeTemplateMeta.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span className={activeTemplateMeta.atsFriendly ? 'font-semibold text-[#0EA5A4]' : 'font-medium text-amber-600 dark:text-amber-400'}>
                      {activeTemplateMeta.atsFriendly ? 'ATS-Friendly Layout' : 'Visual Editorial Layout'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-[#111827] dark:text-white">
                    {activeTemplateMeta.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeTemplateMeta.description}
                  </p>
                  <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="font-semibold text-[#111827] dark:text-slate-200">Best suited for</div>
                    <p className="mt-1 leading-relaxed">{activeTemplateMeta.recommendedFor}</p>
                    <div className="mt-4 font-semibold text-[#111827] dark:text-slate-200">Default typography</div>
                    <p className="mt-1">{activeTemplateMeta.defaultFont}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('templates')}
                  className="mt-6 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 text-sm font-semibold text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Compare All Templates
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-4 lg:col-span-8">
                <div className="mx-auto max-h-[540px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                  <div className="origin-top-left scale-[0.58] sm:scale-[0.72] lg:scale-[0.68]" style={{ width: '210mm', height: '145mm' }}>
                    <ResumeTemplateEngine
                      content={sampleContent}
                      design={{
                        ...previewDesign,
                        showPhoto:
                          selectedTemplate === 'creative' ||
                          selectedTemplate === 'modern-profile' ||
                          selectedTemplate === 'double-column' ||
                          selectedTemplate === 'elegant',
                      }}
                      sectionOrder={DEFAULT_SECTION_ORDER}
                      hiddenSections={[]}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-wide text-[#0EA5A4]">Workflow</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white">
                How ResumeCraft AI works
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Built around an honest, token-efficient architecture that saves you time without hiding your data behind mandatory paywalls or fabricated claims.
              </p>
              <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                <img
                  src={EDITORIAL_REVIEW_URL}
                  alt="Typography sheets and grid layout on a desk bathed in morning light"
                  referrerPolicy="no-referrer"
                  className="h-56 w-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-col justify-center divide-y divide-slate-200 dark:divide-slate-800 lg:col-span-7">
              {[
                {
                  step: '01. Start instantly in the guided wizard',
                  body: 'Pick a template and fill only the sections relevant to your background—from Personal Info and Experience to Projects, Internships, Certifications, and Publications.',
                },
                {
                  step: '02. Refine in the live split-screen editor',
                  body: 'Reorder sections, switch fonts and margins, toggle A4 or US Letter page dimensions, and use full undo/redo with automatic saving on every change.',
                },
                {
                  step: '03. Run deterministic ATS checks & hybrid AI',
                  body: 'Paste a job description to highlight missing keywords locally at zero cost. When you want deeper drafting or cover letters, enable Hybrid AI with explicit consent.',
                },
                {
                  step: '04. Export print-ready PDF or sync to cloud',
                  body: 'Download crisp vector PDFs with selectable text and clickable links. Create an optional account anytime to migrate local guest resumes safely.',
                },
              ].map((item) => (
                <div key={item.step} className="py-6 first:pt-0 last:pb-0">
                  <h3 className="text-lg font-bold text-[#111827] dark:text-white">{item.step}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Hybrid AI Feature Highlights */}
        <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#635BFF]">Hybrid AI Architecture</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white">
                Smarter writing with strict privacy and zero hallucinations
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-6 md:col-span-7">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111827] dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-[#0EA5A4]" />
                  Fact-grounded prompts &amp; explicit consent
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Before any resume text leaves your browser for server-side Gemini processing, ResumeCraft asks for your explicit approval. The prompt layer strictly forbids inventing degrees, employers, dates, or statistics—instead listing missing facts for you to verify.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-6 md:col-span-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111827] dark:text-white">
                  <FileText className="h-4 w-4 text-[#635BFF]" />
                  Token caching &amp; local fallback
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Identical prompts are served from an in-memory cache so you never waste tokens. If your daily limit is reached or you work offline, deterministic local rules keep every feature running.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Free vs Premium Comparison */}
        <section id="pricing" className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#0EA5A4]">Plans</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white">
              Everything essential is free for guests
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-7">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">For individual job seekers</div>
              <h3 className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">Free</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">$0 · No account required for local mode</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                {[
                  'Unlimited local resumes in browser storage',
                  `All ${TEMPLATES.length} templates with full customization controls`,
                  'A4 and US Letter vector PDF & HTML exports',
                  'Full deterministic ATS & keyword analyzer',
                  'Local grammar cleanup and cover letter drafting',
                  'Optional cloud sync & safe guest migration',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0EA5A4]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onStartResume('minimal-ats')}
                className="mt-8 w-full rounded-lg bg-[#635BFF] py-2.5 text-sm font-semibold text-white hover:bg-[#5249F5] transition-colors"
              >
                Start Free Now
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-7">
              <div className="text-xs font-semibold text-[#635BFF]">For high-volume applications</div>
              <h3 className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">Hybrid Pro (Self-Hosted Ready)</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Bring your own server key or Supabase deployment</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                {[
                  'Expanded daily server-side AI token budgets',
                  'Server-side response caching & usage history ledger',
                  'Multi-device cloud sync with Row Level Security SQL schema',
                  'Multi-version resume snapshot history',
                  'AI-tailored cover letters and interview prep packs',
                  'Zero vendor lock-in: deploy to Cloudflare Pages + Supabase',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="mt-8 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 text-sm font-semibold text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Create Sync Account
              </button>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-20">
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white">
              Frequently asked questions
            </h2>
            <div className="mt-8 divide-y divide-slate-200 dark:divide-slate-800">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[#111827] dark:text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B0F19] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-extrabold text-[#111827] dark:text-white">ResumeCraft AI</div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Local-first privacy · Advisory ATS tools · Built for reliable career documents.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
            <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-[#111827] dark:hover:text-white">
              Dashboard
            </button>
            <button type="button" onClick={() => onNavigate('templates')} className="hover:text-[#111827] dark:hover:text-white">
              Templates
            </button>
            <button type="button" onClick={() => onNavigate('ats')} className="hover:text-[#111827] dark:hover:text-white">
              ATS Analyzer
            </button>
            <button type="button" onClick={() => onNavigate('settings')} className="hover:text-[#111827] dark:hover:text-white">
              Privacy &amp; Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
