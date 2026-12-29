import type {
  FontFamily,
  ResumeContent,
  ResumeDesign,
  ResumeRecord,
  SectionKey,
  TemplateId,
  TemplateMetadata,
  UserSettings,
} from '../types/resume';

export const SAMPLE_PORTRAIT_URL = '/src/assets/images/avatar_sample_portrait_1798456739177.jpg';
export const HERO_DESK_URL = '/src/assets/images/hero_workspace_desk_1798456741588.jpg';
export const EDITORIAL_REVIEW_URL = '/src/assets/images/editorial_career_review_1798456743235.jpg';

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'personal',
  'summary',
  'experience',
  'education',
  'skills',
  'strengths',
  'projects',
  'myTime',
  'certifications',
  'languages',
  'awards',
  'internships',
  'volunteer',
  'books',
  'publications',
];

export const TWO_COLUMN_TEMPLATES: TemplateId[] = ['creative', 'modern-profile', 'double-column', 'elegant'];

export const SECTION_META: Record<SectionKey, { label: string; shortLabel: string; description: string; required?: boolean }> = {
  personal: { label: 'Personal Information', shortLabel: 'Personal', description: 'Name, title, contact details, and profile links', required: true },
  summary: { label: 'Professional Summary', shortLabel: 'Summary', description: 'A crisp 2–4 sentence overview of your background' },
  experience: { label: 'Work Experience', shortLabel: 'Experience', description: 'Roles, employment dates, responsibilities, and outcomes' },
  education: { label: 'Education', shortLabel: 'Education', description: 'Degrees, institutions, graduation years, and grades' },
  skills: { label: 'Skills', shortLabel: 'Skills', description: 'Technical, soft, and industry capabilities' },
  strengths: { label: 'Strengths', shortLabel: 'Strengths', description: 'Core differentiators backed by brief evidence' },
  projects: { label: 'Projects', shortLabel: 'Projects', description: 'Key builds, technologies used, and links' },
  myTime: { label: 'My Time', shortLabel: 'My Time', description: 'Visual breakdown of how you invest your workweek' },
  certifications: { label: 'Certifications', shortLabel: 'Certs', description: 'Credentials, issuers, and completion years' },
  languages: { label: 'Languages', shortLabel: 'Languages', description: 'Spoken and written language proficiency' },
  awards: { label: 'Awards & Achievements', shortLabel: 'Awards', description: 'Honors, recognitions, and distinctions' },
  internships: { label: 'Internships', shortLabel: 'Internships', description: 'Early-career placements and fellowships' },
  volunteer: { label: 'Volunteer Experience', shortLabel: 'Volunteer', description: 'Community leadership and pro-bono contributions' },
  books: { label: 'Books & Courses', shortLabel: 'Books', description: 'Books, courses, and learning that shaped your craft' },
  publications: { label: 'Publications & Interests', shortLabel: 'Publications', description: 'Papers, talks, articles, and focused interests' },
};

export const TEMPLATES: TemplateMetadata[] = [
  {
    id: 'minimal-ats',
    name: 'Minimal ATS',
    tagline: 'Linear single-column precision',
    description: 'Single-column typographic structure engineered for clean automated parsing, clear section boundaries, and effortless human scanning.',
    atsFriendly: true,
    category: 'ATS-First',
    defaultAccent: '#111827',
    defaultFont: 'Plus Jakarta Sans',
    layoutStyle: 'single-linear',
    recommendedFor: 'Enterprise applications, software, product, finance, and operations',
  },
  {
    id: 'corporate',
    name: 'Corporate',
    tagline: 'Executive hairline structure',
    description: 'Balanced institutional header with crisp horizontal rules and disciplined hierarchy for consulting, banking, and management roles.',
    atsFriendly: true,
    category: 'Business',
    defaultAccent: '#1E3A5F',
    defaultFont: 'Manrope',
    layoutStyle: 'corporate-band',
    recommendedFor: 'Consulting, finance, legal, corporate strategy, and program management',
  },
  {
    id: 'creative',
    name: 'Creative',
    tagline: 'Editorial sidebar hierarchy',
    description: 'Distinctive two-column composition pairing a structured identity column with generous prose spacing and intentional accent typography.',
    atsFriendly: false,
    category: 'Design',
    defaultAccent: '#635BFF',
    defaultFont: 'Manrope',
    layoutStyle: 'creative-split',
    recommendedFor: 'Direct recruiter outreach, design studios, marketing, and brand teams',
  },
  {
    id: 'fresher',
    name: 'Fresher',
    tagline: 'Education and projects first',
    description: 'Automatically foregrounds education, internships, and projects ahead of full-time history with approachable teal-accented headings.',
    atsFriendly: true,
    category: 'Entry Level',
    defaultAccent: '#0EA5A4',
    defaultFont: 'DM Sans',
    layoutStyle: 'fresher-card',
    recommendedFor: 'Recent graduates, students, career switchers, and internship candidates',
  },
  {
    id: 'executive',
    name: 'Executive',
    tagline: 'Editorial serif authority',
    description: 'Measured serif-forward layout with centered masthead, generous breathing room, and dignified spacing for senior leadership profiles.',
    atsFriendly: true,
    category: 'Leadership',
    defaultAccent: '#111827',
    defaultFont: 'Source Serif 4',
    layoutStyle: 'executive-serif',
    recommendedFor: 'Directors, VPs, C-suite executives, and advisory board members',
  },
  {
    id: 'developer',
    name: 'Developer',
    tagline: 'Compact technical clarity',
    description: 'High-signal technical resume using clean monospace metadata, link-forward header, and grouped stack proficiency lines.',
    atsFriendly: true,
    category: 'Engineering',
    defaultAccent: '#0F172A',
    defaultFont: 'JetBrains Mono',
    layoutStyle: 'developer-mono',
    recommendedFor: 'Software engineers, SREs, data engineers, and technical leads',
  },
  {
    id: 'modern-profile',
    name: 'Modern Profile',
    tagline: 'Tinted icon-badge two-column layout',
    description: 'Airy two-column profile pairing a soft organic photo frame, tinted title banner, icon-badge section headers, dot-separated skills, and visual language meters.',
    atsFriendly: false,
    category: 'Modern',
    defaultAccent: '#6E85E6',
    defaultSecondary: '#0F172A',
    defaultFont: 'Plus Jakarta Sans',
    layoutStyle: 'modern-profile',
    recommendedFor: 'QA consultants, product specialists, analysts, and direct recruiter outreach',
  },
  {
    id: 'double-column',
    name: 'Double Column',
    tagline: 'Balanced two-column showcase',
    description: 'Enhancv-inspired split pairing a generous primary history column with a crisp right sidebar for strengths, skills, time chart, and achievements.',
    atsFriendly: false,
    category: 'Modern',
    defaultAccent: '#0D9488',
    defaultSecondary: '#1E293B',
    defaultFont: 'Plus Jakarta Sans',
    layoutStyle: 'double-column',
    recommendedFor: 'Product managers, designers, marketers, and mid-to-senior individual contributors',
  },
  {
    id: 'timeline',
    name: 'Timeline',
    tagline: 'Career progression spine',
    description: 'Chronological layout featuring a clean vertical progression rail with milestone markers that highlights promotions and career trajectory.',
    atsFriendly: true,
    category: 'Career Growth',
    defaultAccent: '#2563EB',
    defaultSecondary: '#0F172A',
    defaultFont: 'Manrope',
    layoutStyle: 'timeline',
    recommendedFor: 'Senior professionals, team leads, and candidates showcasing steady growth',
  },
  {
    id: 'ivy-league',
    name: 'Ivy League',
    tagline: 'Classic Harvard-style serif',
    description: 'Disciplined single-column academic and institutional layout with centered masthead, crisp uppercase rules, and right-aligned tabular dates.',
    atsFriendly: true,
    category: 'Classic',
    defaultAccent: '#111827',
    defaultSecondary: '#374151',
    defaultFont: 'Lora',
    layoutStyle: 'ivy-league',
    recommendedFor: 'Finance, law, consulting, academia, and competitive graduate roles',
  },
  {
    id: 'elegant',
    name: 'Elegant',
    tagline: 'High-contrast accent sidebar',
    description: 'Refined editorial composition pairing a rich solid-color sidebar with crisp white metadata, serif main headings, and elevated breathing room.',
    atsFriendly: false,
    category: 'Executive',
    defaultAccent: '#1E3A5F',
    defaultSecondary: '#0EA5A4',
    defaultFont: 'Source Serif 4',
    layoutStyle: 'elegant',
    recommendedFor: 'Brand leaders, directors, consultants, and client-facing executives',
  },
  {
    id: 'stylish',
    name: 'Stylish',
    tagline: 'Contemporary geometric tech layout',
    description: 'Modern header framed with an angled geometric corner accent, two-tone title hierarchy, and structured skill chip blocks.',
    atsFriendly: false,
    category: 'Creative',
    defaultAccent: '#4F46E5',
    defaultSecondary: '#0EA5A4',
    defaultFont: 'DM Sans',
    layoutStyle: 'stylish',
    recommendedFor: 'Startups, tech leads, product engineers, and growth roles',
  },
];

export const ACCENT_SWATCHES = [
  { name: 'Deep Navy', value: '#111827' },
  { name: 'Periwinkle', value: '#6E85E6' },
  { name: 'Indigo', value: '#635BFF' },
  { name: 'Teal', value: '#0EA5A4' },
  { name: 'Emerald', value: '#0D9488' },
  { name: 'Royal Blue', value: '#2563EB' },
  { name: 'Slate Blue', value: '#1E3A5F' },
  { name: 'Forest', value: '#14532D' },
  { name: 'Burgundy', value: '#7F1D1D' },
  { name: 'Graphite', value: '#334155' },
];

export const PALETTE_PAIRS = [
  { name: 'Indigo & Teal', primary: '#4F46E5', secondary: '#0EA5A4' },
  { name: 'Navy & Slate', primary: '#1E3A5F', secondary: '#0EA5A4' },
  { name: 'Periwinkle & Ink', primary: '#6E85E6', secondary: '#1E293B' },
  { name: 'Teal & Charcoal', primary: '#0D9488', secondary: '#1E293B' },
  { name: 'Royal & Sky', primary: '#2563EB', secondary: '#0284C7' },
  { name: 'Forest & Amber', primary: '#14532D', secondary: '#B45309' },
  { name: 'Burgundy & Slate', primary: '#7F1D1D', secondary: '#334155' },
  { name: 'Monochrome', primary: '#111827', secondary: '#475569' },
];

export const BACKGROUND_STYLE_OPTIONS: Array<{ value: NonNullable<ResumeDesign['backgroundStyle']>; label: string }> = [
  { value: 'plain', label: 'Clean White' },
  { value: 'top-band', label: 'Top Accent Strip' },
  { value: 'subtle-grid', label: 'Subtle Grid' },
  { value: 'soft-dots', label: 'Soft Dots' },
  { value: 'corner-wave', label: 'Corner Wash' },
];

export const FONT_OPTIONS: Array<{ value: FontFamily; label: string; category: string }> = [
  { value: 'Manrope', label: 'Manrope', category: 'Geometric Sans' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'Modern Sans' },
  { value: 'DM Sans', label: 'DM Sans', category: 'Clean Sans' },
  { value: 'Source Serif 4', label: 'Source Serif 4', category: 'Editorial Serif' },
  { value: 'Lora', label: 'Lora', category: 'Classic Serif' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono', category: 'Technical Mono' },
];

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  defaultPageSize: 'A4',
  defaultTemplateId: 'minimal-ats',
  aiMode: 'hybrid',
  aiConsentRemembered: false,
  dailyTokenLimit: 100000,
  autosaveEnabled: true,
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Only allow safe HTTP(S), mailto, tel, or valid raster data URI images.
 */
export function safeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^(javascript:|vbscript:|data:)/i.test(trimmed)) return null;
  return `https://${trimmed}`;
}

export function safeImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return trimmed;
  return null;
}

export function createEmptyContent(): ResumeContent {
  return {
    personal: {
      fullName: '',
      title: '',
      email: '',
      phone: '',
      location: '',
      photoUrl: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: {
      technical: [],
      soft: [],
      industry: [],
    },
    projects: [],
    strengths: [],
    myTime: [],
    certifications: [],
    languages: [],
    awards: [],
    internships: [],
    volunteer: [],
    books: [],
    publications: [],
  };
}

export function createDefaultDesign(templateId: TemplateId = 'minimal-ats'): ResumeDesign {
  const meta = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
  return {
    templateId: meta.id,
    accentColor: meta.defaultAccent,
    secondaryColor: meta.defaultSecondary ?? '#0F172A',
    fontFamily: meta.defaultFont,
    fontSize: 'standard',
    lineSpacing: 'normal',
    sectionSpacing: 'normal',
    margin: 'normal',
    pageSize: 'A4',
    showPhoto: templateId === 'modern-profile' || templateId === 'elegant',
    photoStyle: templateId === 'modern-profile' || templateId === 'elegant' ? 'circle' : 'rounded',
    backgroundStyle: templateId === 'stylish' ? 'corner-wave' : 'plain',
    columnRatio: templateId === 'double-column' ? 62 : 66,
    headerAlignment: templateId === 'executive' || templateId === 'ivy-league' ? 'center' : 'left',
  };
}

/**
 * Ensures older saved resumes include newly added section keys in sectionOrder
 * without disturbing the user's custom ordering.
 */
export function ensureSectionOrder(order: SectionKey[]): SectionKey[] {
  const missing = DEFAULT_SECTION_ORDER.filter((k) => !order.includes(k));
  if (missing.length === 0) return order;
  return [...order, ...missing];
}

export function createSampleContent(): ResumeContent {
  return {
    personal: {
      fullName: 'Daniel Okafor',
      title: 'Senior Product Engineer',
      email: 'daniel.okafor@example.com',
      phone: '+1 (415) 555-0194',
      location: 'San Francisco, CA',
      photoUrl: SAMPLE_PORTRAIT_URL,
      linkedin: 'linkedin.com/in/danielokafor',
      github: 'github.com/dokafor',
      portfolio: 'danielokafor.dev',
    },
    summary:
      'Full-stack product engineer with 7 years of experience building high-reliability web platforms, design systems, and real-time analytics workflows. Track record of shipping customer-facing architecture that reduces operational latency and accelerates team delivery.',
    experience: [
      {
        id: 'exp_1',
        company: 'Northstar Financial Systems',
        position: 'Senior Product Engineer',
        location: 'San Francisco, CA',
        startDate: 'Mar 2022',
        endDate: 'Present',
        current: true,
        responsibilities:
          'Lead frontend architecture and API orchestration across the merchant reporting suite serving 14,000+ finance teams.',
        achievements: [
          'Reduced dashboard p95 render latency from 2.4s to 620ms through query caching and virtualized tables.',
          'Designed a shared React and TypeScript component library adopted by 6 product squads, cutting duplicate UI code by 38%.',
          'Mentored 4 mid-level engineers through structured design reviews and weekly pairing sessions.',
        ],
      },
      {
        id: 'exp_2',
        company: 'Kestrel Analytics',
        position: 'Software Engineer',
        location: 'Seattle, WA',
        startDate: 'Jun 2019',
        endDate: 'Feb 2022',
        current: false,
        responsibilities:
          'Built collaborative SQL notebooks, automated alerting pipelines, and PDF executive export workflows.',
        achievements: [
          'Engineered scheduled PDF digest generation processing 9,500 weekly reports with 99.8% delivery reliability.',
          'Improved onboarding completion rate by 22% by replacing a multi-modal setup flow with a guided workspace wizard.',
        ],
      },
    ],
    education: [
      {
        id: 'edu_1',
        institution: 'University of Washington',
        degree: 'Bachelor of Science',
        fieldOfStudy: 'Computer Science',
        graduationYear: '2019',
        grade: '3.8 / 4.0 GPA',
        notes: 'Dean’s List · Undergraduate research in human-computer interaction',
      },
    ],
    skills: {
      technical: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'GraphQL', 'Tailwind CSS', 'Docker', 'Playwright'],
      soft: ['Technical Leadership', 'Cross-Functional Communication', 'Mentorship', 'System Design Reviews'],
      industry: ['FinTech Reporting', 'SaaS Architecture', 'Design Systems', 'WCAG Accessibility'],
    },
    projects: [
      {
        id: 'proj_1',
        name: 'LedgerDiff CLI',
        description:
          'Open-source reconciliation tool that compares structured financial CSV exports and produces auditable change summaries.',
        technologies: ['TypeScript', 'Node.js', 'Zod'],
        link: 'github.com/dokafor/ledgerdiff',
        highlights: [
          'Adopted by 300+ engineers for pre-release schema regression checks.',
          'Processes 500k rows in under 1.8 seconds with streaming parsers.',
        ],
      },
    ],
    certifications: [
      {
        id: 'cert_1',
        name: 'AWS Certified Solutions Architect — Associate',
        issuer: 'Amazon Web Services',
        year: '2024',
        credentialUrl: '',
      },
    ],
    languages: [
      { id: 'lang_1', name: 'English', proficiency: 'Native' },
      { id: 'lang_2', name: 'French', proficiency: 'Conversational' },
    ],
    awards: [
      {
        id: 'awd_1',
        title: 'Engineering Excellence Award',
        issuer: 'Northstar Financial Systems',
        year: '2023',
        description: 'Recognized for delivering the multi-currency settlement explorer ahead of Q4 launch.',
      },
    ],
    internships: [],
    volunteer: [
      {
        id: 'vol_1',
        organization: 'Bay Area Code Mentors',
        role: 'Volunteer Web Instructor',
        dates: '2021 – Present',
        description: 'Lead monthly Saturday workshops teaching HTML, TypeScript, and Git fundamentals to career changers.',
      },
    ],
    publications: [
      {
        id: 'pub_1',
        type: 'Publication',
        title: 'Designing Predictable Print Pagination on the Web',
        venueOrContext: 'Frontend Engineering Notes',
        year: '2024',
        url: 'danielokafor.dev/print-pagination',
      },
    ],
    strengths: [
      {
        id: 'str_1',
        title: 'Systems Thinking',
        description: 'Simplifies tangled multi-team UI flows into composable architecture and reliable contracts.',
      },
      {
        id: 'str_2',
        title: 'Performance Focus',
        description: 'Treats sub-second response times and clean rendering budgets as first-class product features.',
      },
      {
        id: 'str_3',
        title: 'Calm Technical Leadership',
        description: 'Aligns engineers, designers, and stakeholders through clear RFCs and steady mentorship.',
      },
    ],
    myTime: [
      { id: 'mt_1', label: 'Architecture & Coding', percentage: 45 },
      { id: 'mt_2', label: 'Design Reviews & Mentoring', percentage: 25 },
      { id: 'mt_3', label: 'Product Discovery & Specs', percentage: 18 },
      { id: 'mt_4', label: 'Performance & Reliability', percentage: 12 },
    ],
    books: [
      {
        id: 'bk_1',
        title: 'Designing Data-Intensive Applications',
        authorOrProvider: 'Martin Kleppmann',
        type: 'Book',
      },
      {
        id: 'bk_2',
        title: 'The Staff Engineer’s Path',
        authorOrProvider: 'Tanya Reilly',
        type: 'Book',
      },
    ],
  };
}

export function calculateCompletionScore(content: ResumeContent): number {
  let score = 0;
  if (content.personal.fullName.trim()) score += 12;
  if (content.personal.title.trim()) score += 6;
  if (content.personal.email.trim()) score += 8;
  if (content.personal.phone.trim()) score += 5;
  if (content.personal.location.trim()) score += 5;
  if (content.personal.linkedin.trim() || content.personal.github.trim() || content.personal.portfolio.trim()) score += 4;
  if (content.summary.trim().length >= 60) score += 12;
  else if (content.summary.trim().length >= 20) score += 6;

  if (content.experience.length > 0) {
    score += 18;
    const hasAchievements = content.experience.some((e) => e.achievements.some((a) => a.trim().length > 10));
    if (hasAchievements) score += 6;
  } else if (content.internships.length > 0) {
    score += 14;
  }

  if (content.education.length > 0) score += 10;

  const totalSkills =
    content.skills.technical.length + content.skills.soft.length + content.skills.industry.length;
  if (totalSkills >= 6) score += 8;
  else if (totalSkills >= 2) score += 4;

  if (content.projects.length > 0) score += 4;
  if (content.certifications.length > 0 || content.awards.length > 0 || content.languages.length > 0) score += 2;

  return Math.min(100, score);
}

export function createNewResume(options?: {
  title?: string;
  templateId?: TemplateId;
  useSample?: boolean;
}): ResumeRecord {
  const templateId = options?.templateId ?? 'minimal-ats';
  const content = options?.useSample ? createSampleContent() : createEmptyContent();
  const design = createDefaultDesign(templateId);
  if (options?.useSample && (templateId === 'creative' || templateId === 'modern-profile' || templateId === 'elegant')) {
    design.showPhoto = true;
  }
  const now = new Date().toISOString();
  return {
    id: createId('res'),
    userId: null,
    title: options?.title ?? (options?.useSample ? 'Senior Product Engineer Resume' : 'Untitled Resume'),
    content,
    design,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
    version: 1,
    versions: [],
    completionScore: calculateCompletionScore(content),
    createdAt: now,
    updatedAt: now,
  };
}
