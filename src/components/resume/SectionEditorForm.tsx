import React, { useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import type { ResumeContent, SectionKey } from '../../types/resume';
import { createId } from '../../lib/defaults';

interface SectionEditorFormProps {
  section: SectionKey;
  content: ResumeContent;
  onChange: (next: ResumeContent) => void;
  onQuickAI?: (task: 'summary' | 'enhance_experience' | 'project_description' | 'skills' | 'grammar', text?: string) => void;
}

const inputCls =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white placeholder:text-slate-400 focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20';
const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

const TagEditor: React.FC<{
  label: string;
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}> = ({ label, items, placeholder, onChange }) => {
  const [draft, setDraft] = useState('');

  const add = () => {
    const parts = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const unique = Array.from(new Set([...items, ...parts]));
    onChange(unique);
    setDraft('');
  };

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className={inputCls}
        />
        <button
          type="button"
          onClick={add}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Add
        </button>
      </div>
      {items.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onChange(items.filter((i) => i !== item))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 hover:border-red-300 hover:text-red-600 transition-colors"
              title="Click to remove"
            >
              <span>{item}</span>
              <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const SectionEditorForm: React.FC<SectionEditorFormProps> = ({
  section,
  content,
  onChange,
  onQuickAI,
}) => {
  const handlePhotoUpload = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) return;
    if (file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          ...content,
          personal: { ...content.personal, photoUrl: reader.result },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  switch (section) {
    case 'personal':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Full Name *</label>
              <input
                type="text"
                value={content.personal.fullName}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, fullName: e.target.value } })}
                placeholder="Alex Morgan"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Professional Title</label>
              <input
                type="text"
                value={content.personal.title}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, title: e.target.value } })}
                placeholder="Product Manager"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={content.personal.email}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, email: e.target.value } })}
                placeholder="alex@example.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Phone</label>
              <input
                type="tel"
                value={content.personal.phone}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, phone: e.target.value } })}
                placeholder="+1 (555) 123-4567"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Location</label>
              <input
                type="text"
                value={content.personal.location}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, location: e.target.value } })}
                placeholder="London, UK / Remote"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>LinkedIn URL</label>
              <input
                type="text"
                value={content.personal.linkedin}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, linkedin: e.target.value } })}
                placeholder="linkedin.com/in/yourhandle"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>GitHub URL</label>
              <input
                type="text"
                value={content.personal.github}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, github: e.target.value } })}
                placeholder="github.com/yourhandle"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Portfolio / Website</label>
              <input
                type="text"
                value={content.personal.portfolio}
                onChange={(e) => onChange({ ...content, personal: { ...content.personal, portfolio: e.target.value } })}
                placeholder="yourname.dev"
                className={inputCls}
              />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <label className={labelCls}>Profile Photo (Optional — PNG/JPEG/WebP, max 1.5 MB)</label>
            <div className="flex flex-wrap items-center gap-3">
              {content.personal.photoUrl && (
                <img
                  src={content.personal.photoUrl}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-lg border border-slate-200 object-cover"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
              {content.personal.photoUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...content, personal: { ...content.personal, photoUrl: '' } })}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
        </div>
      );

    case 'summary':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className={labelCls}>Professional Summary</label>
            {onQuickAI && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onQuickAI('grammar', content.summary)}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#111827] dark:hover:text-white"
                >
                  Fix Grammar
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAI('summary', content.summary)}
                  className="text-xs font-semibold text-[#635BFF] hover:text-[#5249F5]"
                >
                  Draft with AI
                </button>
              </div>
            )}
          </div>
          <textarea
            rows={5}
            value={content.summary}
            onChange={(e) => onChange({ ...content, summary: e.target.value })}
            placeholder="Write 2–4 crisp sentences summarizing your domain expertise, notable work, and target contribution."
            className={inputCls}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {(() => {
                const words = content.summary.trim() ? content.summary.trim().split(/\s+/).length : 0;
                if (words === 0) return 'Aim for 45–80 words focused on real outcomes.';
                if (words < 30) return 'Tip: Add a concrete outcome or area of specialty (30+ words).';
                if (words > 95) return 'Tip: Consider tightening to keep recruiters scanning fast.';
                return 'Good length for quick recruiter scanning.';
              })()}
            </span>
            <span className="font-mono tabular-nums">{content.summary.trim() ? content.summary.trim().split(/\s+/).length : 0} words</span>
          </div>
        </div>
      );

    case 'experience':
      return (
        <div className="space-y-5">
          {content.experience.map((exp, idx) => (
            <div key={exp.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Role {idx + 1}{exp.company ? ` · ${exp.company}` : ''}
                </span>
                <div className="flex items-center gap-3">
                  {onQuickAI && (
                    <button
                      type="button"
                      onClick={() => onQuickAI('enhance_experience', [exp.responsibilities, ...exp.achievements].join('\n'))}
                      className="text-xs font-semibold text-[#635BFF] hover:text-[#5249F5]"
                    >
                      Enhance with AI
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Remove experience"
                    onClick={() => onChange({ ...content, experience: content.experience.filter((e) => e.id !== exp.id) })}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Position</label>
                  <input
                    type="text"
                    value={exp.position}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, position: e.target.value };
                      onChange({ ...content, experience: next });
                    }}
                    placeholder="Senior Software Engineer"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Company</label>
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      onChange({ ...content, experience: next });
                    }}
                    placeholder="Organization Name"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Start Date</label>
                  <input
                    type="text"
                    value={exp.startDate}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, startDate: e.target.value };
                      onChange({ ...content, experience: next });
                    }}
                    placeholder="Jan 2022"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>End Date</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      disabled={exp.current}
                      value={exp.current ? 'Present' : exp.endDate}
                      onChange={(e) => {
                        const next = [...content.experience];
                        next[idx] = { ...exp, endDate: e.target.value };
                        onChange({ ...content, experience: next });
                      }}
                      placeholder="Present"
                      className={`${inputCls} disabled:opacity-60`}
                    />
                    <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                      <input
                        type="checkbox"
                        checked={exp.current}
                        onChange={(e) => {
                          const next = [...content.experience];
                          next[idx] = { ...exp, current: e.target.checked };
                          onChange({ ...content, experience: next });
                        }}
                      />
                      Current
                    </label>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Location (Optional)</label>
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, location: e.target.value };
                      onChange({ ...content, experience: next });
                    }}
                    placeholder="City, Country or Remote"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Role Scope / Responsibilities</label>
                <textarea
                  rows={2}
                  value={exp.responsibilities}
                  onChange={(e) => {
                    const next = [...content.experience];
                    next[idx] = { ...exp, responsibilities: e.target.value };
                    onChange({ ...content, experience: next });
                  }}
                  placeholder="Briefly describe the product, team, or scope you owned."
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Key Achievements (One bullet per line)</label>
                <textarea
                  rows={3}
                  value={exp.achievements.join('\n')}
                  onChange={(e) => {
                    const next = [...content.experience];
                    next[idx] = { ...exp, achievements: e.target.value.split('\n') };
                    onChange({ ...content, experience: next });
                  }}
                  placeholder="Reduced onboarding drop-off by 18% through guided configuration..."
                  className={inputCls}
                />
                {(() => {
                  const bullets = exp.achievements.map((a) => a.trim()).filter(Boolean);
                  if (bullets.length === 0) return null;
                  const quantified = bullets.filter((b) => /\d+[%kKmMbB+$]?|\$\d+/.test(b)).length;
                  const weak = bullets.filter((b) => /^(worked on|helped|responsible for|assisted with|did )/i.test(b)).length;
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">
                        {quantified}/{bullets.length} bullets include metrics
                      </span>
                      {weak > 0 && (
                        <span className="text-amber-600 dark:text-amber-400">
                          {weak} start with passive phrasing (e.g. &ldquo;worked on&rdquo;)
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                experience: [
                  ...content.experience,
                  {
                    id: createId('exp'),
                    company: '',
                    position: '',
                    location: '',
                    startDate: '',
                    endDate: '',
                    current: false,
                    responsibilities: '',
                    achievements: [],
                  },
                ],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Work Experience
          </button>
        </div>
      );

    case 'education':
      return (
        <div className="space-y-4">
          {content.education.map((edu, idx) => (
            <div key={edu.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Education {idx + 1}</span>
                <button
                  type="button"
                  aria-label="Remove education"
                  onClick={() => onChange({ ...content, education: content.education.filter((e) => e.id !== edu.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Institution</label>
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, institution: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="University Name"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Degree</label>
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, degree: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="Bachelor of Science"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Field of Study</label>
                  <input
                    type="text"
                    value={edu.fieldOfStudy}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, fieldOfStudy: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="Computer Science"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Graduation Year</label>
                  <input
                    type="text"
                    value={edu.graduationYear}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, graduationYear: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="2024"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Grade / GPA (Optional)</label>
                  <input
                    type="text"
                    value={edu.grade}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, grade: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="3.8 / 4.0"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Notes / Honors (Optional)</label>
                  <input
                    type="text"
                    value={edu.notes}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, notes: e.target.value };
                      onChange({ ...content, education: next });
                    }}
                    placeholder="Dean's List, relevant thesis, or coursework"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                education: [
                  ...content.education,
                  { id: createId('edu'), institution: '', degree: '', fieldOfStudy: '', graduationYear: '', grade: '', notes: '' },
                ],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Education
          </button>
        </div>
      );

    case 'skills':
      return (
        <div className="space-y-5">
          {onQuickAI && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onQuickAI('skills')}
                className="text-xs font-semibold text-[#635BFF] hover:text-[#5249F5]"
              >
                Suggest Skills with AI
              </button>
            </div>
          )}
          <TagEditor
            label="Technical Skills"
            items={content.skills.technical}
            placeholder="e.g. TypeScript, React, SQL (press Enter or comma)"
            onChange={(technical) => onChange({ ...content, skills: { ...content.skills, technical } })}
          />
          <TagEditor
            label="Soft Skills"
            items={content.skills.soft}
            placeholder="e.g. Leadership, Stakeholder Communication"
            onChange={(soft) => onChange({ ...content, skills: { ...content.skills, soft } })}
          />
          <TagEditor
            label="Industry & Domain Skills"
            items={content.skills.industry}
            placeholder="e.g. FinTech, Healthcare Compliance, SaaS"
            onChange={(industry) => onChange({ ...content, skills: { ...content.skills, industry } })}
          />
        </div>
      );

    case 'projects':
      return (
        <div className="space-y-4">
          {content.projects.map((proj, idx) => (
            <div key={proj.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Project {idx + 1}</span>
                <div className="flex items-center gap-3">
                  {onQuickAI && (
                    <button
                      type="button"
                      onClick={() => onQuickAI('project_description', `${proj.name}: ${proj.description} (${proj.technologies.join(', ')})`)}
                      className="text-xs font-semibold text-[#635BFF] hover:text-[#5249F5]"
                    >
                      Refine with AI
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Remove project"
                    onClick={() => onChange({ ...content, projects: content.projects.filter((p) => p.id !== proj.id) })}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Project Name</label>
                  <input
                    type="text"
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...content.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      onChange({ ...content, projects: next });
                    }}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Project Link</label>
                  <input
                    type="text"
                    value={proj.link}
                    onChange={(e) => {
                      const next = [...content.projects];
                      next[idx] = { ...proj, link: e.target.value };
                      onChange({ ...content, projects: next });
                    }}
                    placeholder="github.com/you/project"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Description</label>
                <textarea
                  rows={2}
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...content.projects];
                    next[idx] = { ...proj, description: e.target.value };
                    onChange({ ...content, projects: next });
                  }}
                  className={inputCls}
                />
              </div>
              <TagEditor
                label="Technologies"
                items={proj.technologies}
                placeholder="React, Go, PostgreSQL"
                onChange={(technologies) => {
                  const next = [...content.projects];
                  next[idx] = { ...proj, technologies };
                  onChange({ ...content, projects: next });
                }}
              />
              <div>
                <label className={labelCls}>Highlights (One per line)</label>
                <textarea
                  rows={2}
                  value={proj.highlights.join('\n')}
                  onChange={(e) => {
                    const next = [...content.projects];
                    next[idx] = { ...proj, highlights: e.target.value.split('\n') };
                    onChange({ ...content, projects: next });
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                projects: [
                  ...content.projects,
                  { id: createId('proj'), name: '', description: '', technologies: [], link: '', highlights: [] },
                ],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Project
          </button>
        </div>
      );

    case 'certifications':
      return (
        <div className="space-y-4">
          {content.certifications.map((cert, idx) => (
            <div key={cert.id} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label className={labelCls}>Certification Name</label>
                <input
                  type="text"
                  value={cert.name}
                  onChange={(e) => {
                    const next = [...content.certifications];
                    next[idx] = { ...cert, name: e.target.value };
                    onChange({ ...content, certifications: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-4">
                <label className={labelCls}>Issuer</label>
                <input
                  type="text"
                  value={cert.issuer}
                  onChange={(e) => {
                    const next = [...content.certifications];
                    next[idx] = { ...cert, issuer: e.target.value };
                    onChange({ ...content, certifications: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Year</label>
                <input
                  type="text"
                  value={cert.year}
                  onChange={(e) => {
                    const next = [...content.certifications];
                    next[idx] = { ...cert, year: e.target.value };
                    onChange({ ...content, certifications: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="flex items-end justify-end sm:col-span-1">
                <button
                  type="button"
                  aria-label="Remove certification"
                  onClick={() => onChange({ ...content, certifications: content.certifications.filter((c) => c.id !== cert.id) })}
                  className="p-2 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="sm:col-span-12">
                <label className={labelCls}>Credential URL (Optional)</label>
                <input
                  type="text"
                  value={cert.credentialUrl}
                  onChange={(e) => {
                    const next = [...content.certifications];
                    next[idx] = { ...cert, credentialUrl: e.target.value };
                    onChange({ ...content, certifications: next });
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                certifications: [...content.certifications, { id: createId('cert'), name: '', issuer: '', year: '', credentialUrl: '' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Certification
          </button>
        </div>
      );

    case 'languages':
      return (
        <div className="space-y-3">
          {content.languages.map((lang, idx) => (
            <div key={lang.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <input
                type="text"
                value={lang.name}
                onChange={(e) => {
                  const next = [...content.languages];
                  next[idx] = { ...lang, name: e.target.value };
                  onChange({ ...content, languages: next });
                }}
                placeholder="Language (e.g. Spanish)"
                className={`${inputCls} flex-1 min-w-[140px]`}
              />
              <select
                value={lang.proficiency}
                onChange={(e) => {
                  const next = [...content.languages];
                  next[idx] = { ...lang, proficiency: e.target.value as typeof lang.proficiency };
                  onChange({ ...content, languages: next });
                }}
                className={`${inputCls} w-40`}
              >
                {['Native', 'Fluent', 'Professional', 'Conversational', 'Basic'].map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Remove language"
                onClick={() => onChange({ ...content, languages: content.languages.filter((l) => l.id !== lang.id) })}
                className="p-2 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                languages: [...content.languages, { id: createId('lang'), name: '', proficiency: 'Professional' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Language
          </button>
        </div>
      );

    case 'awards':
      return (
        <div className="space-y-4">
          {content.awards.map((awd, idx) => (
            <div key={awd.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-label="Remove award"
                  onClick={() => onChange({ ...content, awards: content.awards.filter((a) => a.id !== awd.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={awd.title}
                  onChange={(e) => {
                    const next = [...content.awards];
                    next[idx] = { ...awd, title: e.target.value };
                    onChange({ ...content, awards: next });
                  }}
                  placeholder="Award Title"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={awd.issuer}
                  onChange={(e) => {
                    const next = [...content.awards];
                    next[idx] = { ...awd, issuer: e.target.value };
                    onChange({ ...content, awards: next });
                  }}
                  placeholder="Issuer"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={awd.year}
                  onChange={(e) => {
                    const next = [...content.awards];
                    next[idx] = { ...awd, year: e.target.value };
                    onChange({ ...content, awards: next });
                  }}
                  placeholder="Year"
                  className={inputCls}
                />
              </div>
              <textarea
                rows={2}
                value={awd.description}
                onChange={(e) => {
                  const next = [...content.awards];
                  next[idx] = { ...awd, description: e.target.value };
                  onChange({ ...content, awards: next });
                }}
                placeholder="Short reason for recognition"
                className={inputCls}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                awards: [...content.awards, { id: createId('awd'), title: '', issuer: '', year: '', description: '' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Award
          </button>
        </div>
      );

    case 'internships':
      return (
        <div className="space-y-4">
          {content.internships.map((item, idx) => (
            <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Internship {idx + 1}</span>
                <button
                  type="button"
                  aria-label="Remove internship"
                  onClick={() => onChange({ ...content, internships: content.internships.filter((i) => i.id !== item.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={item.role}
                  onChange={(e) => {
                    const next = [...content.internships];
                    next[idx] = { ...item, role: e.target.value };
                    onChange({ ...content, internships: next });
                  }}
                  placeholder="Intern Role"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={item.company}
                  onChange={(e) => {
                    const next = [...content.internships];
                    next[idx] = { ...item, company: e.target.value };
                    onChange({ ...content, internships: next });
                  }}
                  placeholder="Company"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={item.startDate}
                  onChange={(e) => {
                    const next = [...content.internships];
                    next[idx] = { ...item, startDate: e.target.value };
                    onChange({ ...content, internships: next });
                  }}
                  placeholder="Start Date"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={item.endDate}
                  onChange={(e) => {
                    const next = [...content.internships];
                    next[idx] = { ...item, endDate: e.target.value };
                    onChange({ ...content, internships: next });
                  }}
                  placeholder="End Date"
                  className={inputCls}
                />
              </div>
              <textarea
                rows={2}
                value={item.summary}
                onChange={(e) => {
                  const next = [...content.internships];
                  next[idx] = { ...item, summary: e.target.value };
                  onChange({ ...content, internships: next });
                }}
                placeholder="Summary of responsibilities"
                className={inputCls}
              />
              <textarea
                rows={2}
                value={item.achievements.join('\n')}
                onChange={(e) => {
                  const next = [...content.internships];
                  next[idx] = { ...item, achievements: e.target.value.split('\n') };
                  onChange({ ...content, internships: next });
                }}
                placeholder="Key outcomes (one per line)"
                className={inputCls}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                internships: [
                  ...content.internships,
                  { id: createId('int'), company: '', role: '', startDate: '', endDate: '', summary: '', achievements: [] },
                ],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Internship
          </button>
        </div>
      );

    case 'volunteer':
      return (
        <div className="space-y-4">
          {content.volunteer.map((vol, idx) => (
            <div key={vol.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-label="Remove volunteer entry"
                  onClick={() => onChange({ ...content, volunteer: content.volunteer.filter((v) => v.id !== vol.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={vol.role}
                  onChange={(e) => {
                    const next = [...content.volunteer];
                    next[idx] = { ...vol, role: e.target.value };
                    onChange({ ...content, volunteer: next });
                  }}
                  placeholder="Role"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={vol.organization}
                  onChange={(e) => {
                    const next = [...content.volunteer];
                    next[idx] = { ...vol, organization: e.target.value };
                    onChange({ ...content, volunteer: next });
                  }}
                  placeholder="Organization"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={vol.dates}
                  onChange={(e) => {
                    const next = [...content.volunteer];
                    next[idx] = { ...vol, dates: e.target.value };
                    onChange({ ...content, volunteer: next });
                  }}
                  placeholder="2022 – Present"
                  className={inputCls}
                />
              </div>
              <textarea
                rows={2}
                value={vol.description}
                onChange={(e) => {
                  const next = [...content.volunteer];
                  next[idx] = { ...vol, description: e.target.value };
                  onChange({ ...content, volunteer: next });
                }}
                placeholder="Contribution summary"
                className={inputCls}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                volunteer: [...content.volunteer, { id: createId('vol'), organization: '', role: '', dates: '', description: '' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Volunteer Experience
          </button>
        </div>
      );

    case 'publications':
      return (
        <div className="space-y-4">
          {content.publications.map((pub, idx) => (
            <div key={pub.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={pub.type}
                  onChange={(e) => {
                    const next = [...content.publications];
                    next[idx] = { ...pub, type: e.target.value as 'Publication' | 'Interest' };
                    onChange({ ...content, publications: next });
                  }}
                  className={`${inputCls} w-36`}
                >
                  <option value="Publication">Publication</option>
                  <option value="Interest">Interest</option>
                </select>
                <button
                  type="button"
                  aria-label="Remove entry"
                  onClick={() => onChange({ ...content, publications: content.publications.filter((p) => p.id !== pub.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={pub.title}
                  onChange={(e) => {
                    const next = [...content.publications];
                    next[idx] = { ...pub, title: e.target.value };
                    onChange({ ...content, publications: next });
                  }}
                  placeholder="Title or topic"
                  className={`${inputCls} sm:col-span-2`}
                />
                <input
                  type="text"
                  value={pub.year}
                  onChange={(e) => {
                    const next = [...content.publications];
                    next[idx] = { ...pub, year: e.target.value };
                    onChange({ ...content, publications: next });
                  }}
                  placeholder="Year"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={pub.venueOrContext}
                  onChange={(e) => {
                    const next = [...content.publications];
                    next[idx] = { ...pub, venueOrContext: e.target.value };
                    onChange({ ...content, publications: next });
                  }}
                  placeholder="Journal, blog, or context"
                  className={`${inputCls} sm:col-span-2`}
                />
                <input
                  type="text"
                  value={pub.url}
                  onChange={(e) => {
                    const next = [...content.publications];
                    next[idx] = { ...pub, url: e.target.value };
                    onChange({ ...content, publications: next });
                  }}
                  placeholder="URL (optional)"
                  className={inputCls}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                publications: [
                  ...content.publications,
                  { id: createId('pub'), type: 'Publication', title: '', venueOrContext: '', year: '', url: '' },
                ],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Publication or Interest
          </button>
        </div>
      );

    case 'strengths': {
      const strengths = content.strengths ?? [];
      return (
        <div className="space-y-4">
          {strengths.map((st, idx) => (
            <div key={st.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Strength {idx + 1}</span>
                <button
                  type="button"
                  aria-label="Remove strength"
                  onClick={() => onChange({ ...content, strengths: strengths.filter((s) => s.id !== st.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={st.title}
                onChange={(e) => {
                  const next = [...strengths];
                  next[idx] = { ...st, title: e.target.value };
                  onChange({ ...content, strengths: next });
                }}
                placeholder="e.g. Systems Thinking, Calm Under Pressure"
                className={inputCls}
              />
              <textarea
                rows={2}
                value={st.description}
                onChange={(e) => {
                  const next = [...strengths];
                  next[idx] = { ...st, description: e.target.value };
                  onChange({ ...content, strengths: next });
                }}
                placeholder="One brief sentence proving this strength in practice."
                className={inputCls}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                strengths: [...strengths, { id: createId('str'), title: '', description: '' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Strength
          </button>
        </div>
      );
    }

    case 'myTime': {
      const slices = content.myTime ?? [];
      const total = slices.reduce((sum, s) => sum + (Number(s.percentage) || 0), 0);
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Slices auto-normalize inside the donut chart.</span>
            <span className="font-mono tabular-nums font-semibold">Total: {total}%</span>
          </div>
          {slices.map((sl, idx) => (
            <div key={sl.id} className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <input
                type="text"
                value={sl.label}
                onChange={(e) => {
                  const next = [...slices];
                  next[idx] = { ...sl, label: e.target.value };
                  onChange({ ...content, myTime: next });
                }}
                placeholder="Focus area (e.g. Coding & Architecture)"
                className={`${inputCls} flex-1 min-w-[160px]`}
              />
              <input
                type="number"
                min={1}
                max={100}
                value={sl.percentage}
                onChange={(e) => {
                  const next = [...slices];
                  next[idx] = { ...sl, percentage: Math.max(1, Math.min(100, Number(e.target.value) || 0)) };
                  onChange({ ...content, myTime: next });
                }}
                aria-label="Percentage share"
                className={`${inputCls} w-20 font-mono tabular-nums`}
              />
              <button
                type="button"
                aria-label="Remove slice"
                onClick={() => onChange({ ...content, myTime: slices.filter((s) => s.id !== sl.id) })}
                className="p-2 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                myTime: [...slices, { id: createId('mt'), label: '', percentage: 25 }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Time Slice
          </button>
        </div>
      );
    }

    case 'books': {
      const books = content.books ?? [];
      return (
        <div className="space-y-4">
          {books.map((bk, idx) => (
            <div key={bk.id} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={bk.type}
                  onChange={(e) => {
                    const next = [...books];
                    next[idx] = { ...bk, type: e.target.value as 'Book' | 'Course' };
                    onChange({ ...content, books: next });
                  }}
                  className={`${inputCls} w-32`}
                >
                  <option value="Book">Book</option>
                  <option value="Course">Course</option>
                </select>
                <button
                  type="button"
                  aria-label="Remove book or course"
                  onClick={() => onChange({ ...content, books: books.filter((b) => b.id !== bk.id) })}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={bk.title}
                  onChange={(e) => {
                    const next = [...books];
                    next[idx] = { ...bk, title: e.target.value };
                    onChange({ ...content, books: next });
                  }}
                  placeholder="Title"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={bk.authorOrProvider}
                  onChange={(e) => {
                    const next = [...books];
                    next[idx] = { ...bk, authorOrProvider: e.target.value };
                    onChange({ ...content, books: next });
                  }}
                  placeholder="Author or Platform"
                  className={inputCls}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...content,
                books: [...books, { id: createId('bk'), title: '', authorOrProvider: '', type: 'Book' }],
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Book or Course
          </button>
        </div>
      );
    }
  }
};
