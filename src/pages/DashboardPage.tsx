import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  FilePlus2,
  FileText,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ResumeRecord, UserProfile } from '../types/resume';
import { DEFAULT_SECTION_ORDER, TEMPLATES } from '../lib/defaults';

interface DashboardPageProps {
  resumes: ResumeRecord[];
  user: UserProfile | null;
  onCreateBlank: () => void;
  onCreateFromWizard: () => void;
  onOpenImport: () => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onOpenAuth: () => void;
  onOpenTemplates: () => void;
}

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  resumes,
  user,
  onCreateBlank,
  onCreateFromWizard,
  onOpenImport,
  onEdit,
  onDuplicate,
  onRename,
  onDelete,
  onOpenAuth,
  onOpenTemplates,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'completion'>('updated');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? resumes.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.content.personal.fullName.toLowerCase().includes(q) ||
            r.content.personal.title.toLowerCase().includes(q) ||
            r.design.templateId.toLowerCase().includes(q)
        )
      : [...resumes];

    if (sortBy === 'updated') {
      list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } else if (sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list.sort((a, b) => b.completionScore - a.completionScore);
    }
    return list;
  }, [resumes, query, sortBy]);

  const mostRecent = useMemo(() => {
    if (resumes.length === 0) return null;
    return [...resumes].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  }, [resumes]);

  const startRename = (r: ResumeRecord) => {
    setRenamingId(r.id);
    setRenameValue(r.title);
  };

  const commitRename = () => {
    if (renamingId && renameValue.trim()) {
      onRename(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            Your Resumes
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {user ? `Synced to ${user.email}` : 'Saved locally in this browser'} · {resumes.length} document{resumes.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In to Sync
            </button>
          )}
          <button
            type="button"
            onClick={onCreateFromWizard}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0EA5A4]" />
            Guided Wizard
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0EA5A4] bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0EA5A4] hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Existing Resume
          </button>
          <button
            type="button"
            onClick={onCreateBlank}
            className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5] transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Create New Resume
          </button>
        </div>
      </div>

      {/* Two Primary Quick-Start Action Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={onCreateFromWizard}
          className="flex items-start gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 text-left transition-colors hover:border-[#635BFF]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-[#635BFF]">
            <FilePlus2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#111827] dark:text-white">
              Create New Resume
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Start fresh in our {DEFAULT_SECTION_ORDER.length}-section guided builder with ATS-ready and visual templates.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenImport}
          className="flex items-start gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 text-left transition-colors hover:border-[#0EA5A4]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/50 text-[#0EA5A4]">
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#111827] dark:text-white">
              Upload Existing Resume
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Import PDF, DOCX, or DOC (incl. scanned OCR), verify fields, enhance, and convert template.
            </p>
          </div>
        </button>
      </div>

      {/* Recently Edited Spotlight */}
      {mostRecent && !query && (
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>Recently edited</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{formatRelative(mostRecent.updatedAt)}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">{mostRecent.completionScore}% complete</span>
            </div>
            <div className="mt-1 text-base font-bold text-[#111827] dark:text-white">{mostRecent.title}</div>
          </div>
          <button
            type="button"
            onClick={() => onEdit(mostRecent.id)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#111827] dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-[#111827] hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Resume Editing
          </button>
        </div>
      )}

      {/* Search & Sort Controls */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resumes by title, name, or template..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] py-2 pl-9 pr-3 text-sm text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {([
            ['updated', 'Recent'],
            ['title', 'Name'],
            ['completion', 'Completion'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSortBy(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                sortBy === key
                  ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State or Resume Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-6 py-16 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="mt-4 text-lg font-bold text-[#111827] dark:text-white">
            {query ? 'No matching resumes found' : 'Create your first resume'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {query
              ? 'Try clearing your search filter or creating a new document.'
              : `Start in the guided step-by-step wizard or browse our ${TEMPLATES.length} ATS-ready and visual templates.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onCreateFromWizard}
              className="rounded-lg bg-[#635BFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249F5] transition-colors"
            >
              Create New Resume
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 rounded-lg border border-[#0EA5A4] px-5 py-2.5 text-sm font-semibold text-[#0EA5A4] hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Upload Existing Resume
            </button>
            <button
              type="button"
              onClick={onOpenTemplates}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Browse Templates
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((resume) => {
            const tpl = TEMPLATES.find((t) => t.id === resume.design.templateId) ?? TEMPLATES[0];
            const isRenaming = renamingId === resume.id;
            const isConfirmingDelete = confirmDeleteId === resume.id;

            return (
              <div
                key={resume.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {tpl.name}
                      {tpl.atsFriendly ? ' · ATS' : ''}
                      {resume.originalFile ? ` · Original ${resume.originalFile.ext.toUpperCase()}` : ''}
                    </span>
                    <span className="font-mono tabular-nums">{resume.design.pageSize}</span>
                  </div>

                  {isRenaming ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="flex-1 rounded-md border border-[#635BFF] bg-white dark:bg-slate-900 px-2.5 py-1 text-sm font-semibold text-[#111827] dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={commitRename}
                        className="rounded-md bg-[#635BFF] px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEdit(resume.id)}
                      className="mt-2 block text-left text-base font-bold text-[#111827] dark:text-white hover:text-[#635BFF] transition-colors"
                    >
                      {resume.title}
                    </button>
                  )}

                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>{resume.content.personal.fullName || 'No owner name yet'}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">{formatRelative(resume.updatedAt)}</span>
                  </div>

                  {/* Completion bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Completion</span>
                      <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-slate-200">
                        {resume.completionScore}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${resume.completionScore}%`,
                          backgroundColor: resume.completionScore >= 75 ? '#0EA5A4' : '#635BFF',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3.5">
                  <button
                    type="button"
                    onClick={() => onEdit(resume.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635BFF] hover:text-[#5249F5]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Rename"
                      aria-label="Rename resume"
                      onClick={() => startRename(resume)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate"
                      aria-label="Duplicate resume"
                      onClick={() => onDuplicate(resume.id)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {isConfirmingDelete ? (
                      <div className="ml-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(resume.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded px-1.5 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="Delete"
                        aria-label="Delete resume"
                        onClick={() => setConfirmDeleteId(resume.id)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
