import type {
  EnhancementAction,
  GranularSuggestion,
  ResumeContent,
} from '../types/resume';
import { analyzeResumeATS } from './atsAnalyzer';
import { createDefaultDesign, createEmptyContent, createId, DEFAULT_SECTION_ORDER } from './defaults';

/**
 * Safely normalize partial/unknown extracted JSON (from AI or local parser)
 * into a complete validated ResumeContent structure with zero fabricated values.
 */
export function normalizeExtractedContent(raw: unknown): ResumeContent {
  const base = createEmptyContent();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (obj.personal && typeof obj.personal === 'object') {
    const p = obj.personal as Record<string, unknown>;
    base.personal = {
      fullName: typeof p.fullName === 'string' ? p.fullName.trim() : '',
      title: typeof p.title === 'string' ? p.title.trim() : '',
      email: typeof p.email === 'string' ? p.email.trim() : '',
      phone: typeof p.phone === 'string' ? p.phone.trim() : '',
      location: typeof p.location === 'string' ? p.location.trim() : '',
      photoUrl: '',
      linkedin: typeof p.linkedin === 'string' ? p.linkedin.trim() : '',
      github: typeof p.github === 'string' ? p.github.trim() : '',
      portfolio: typeof p.portfolio === 'string' ? p.portfolio.trim() : '',
    };
  }

  base.summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';

  if (Array.isArray(obj.experience)) {
    base.experience = obj.experience
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((e) => ({
        id: createId('exp'),
        company: String(e.company ?? '').trim(),
        position: String(e.position ?? '').trim(),
        location: String(e.location ?? '').trim(),
        startDate: String(e.startDate ?? '').trim(),
        endDate: String(e.endDate ?? '').trim(),
        current: Boolean(e.current) || /present|current/i.test(String(e.endDate ?? '')),
        responsibilities: String(e.responsibilities ?? '').trim(),
        achievements: Array.isArray(e.achievements) ? e.achievements.map((a) => String(a).trim()).filter(Boolean) : [],
      }));
  }

  if (Array.isArray(obj.education)) {
    base.education = obj.education
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((e) => ({
        id: createId('edu'),
        institution: String(e.institution ?? '').trim(),
        degree: String(e.degree ?? '').trim(),
        fieldOfStudy: String(e.fieldOfStudy ?? '').trim(),
        graduationYear: String(e.graduationYear ?? '').trim(),
        grade: String(e.grade ?? '').trim(),
        notes: String(e.notes ?? '').trim(),
      }));
  }

  if (obj.skills && typeof obj.skills === 'object') {
    const s = obj.skills as Record<string, unknown>;
    base.skills = {
      technical: Array.isArray(s.technical) ? s.technical.map((x) => String(x).trim()).filter(Boolean) : [],
      soft: Array.isArray(s.soft) ? s.soft.map((x) => String(x).trim()).filter(Boolean) : [],
      industry: Array.isArray(s.industry) ? s.industry.map((x) => String(x).trim()).filter(Boolean) : [],
    };
  }

  if (Array.isArray(obj.projects)) {
    base.projects = obj.projects
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((p) => ({
        id: createId('proj'),
        name: String(p.name ?? '').trim(),
        description: String(p.description ?? '').trim(),
        technologies: Array.isArray(p.technologies) ? p.technologies.map((x) => String(x).trim()).filter(Boolean) : [],
        link: String(p.link ?? '').trim(),
        highlights: Array.isArray(p.highlights) ? p.highlights.map((x) => String(x).trim()).filter(Boolean) : [],
      }));
  }

  if (Array.isArray(obj.certifications)) {
    base.certifications = obj.certifications
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((c) => ({
        id: createId('cert'),
        name: String(c.name ?? '').trim(),
        issuer: String(c.issuer ?? '').trim(),
        year: String(c.year ?? '').trim(),
        credentialUrl: String(c.credentialUrl ?? '').trim(),
      }));
  }

  if (Array.isArray(obj.languages)) {
    const allowedLevels = ['Native', 'Fluent', 'Professional', 'Conversational', 'Basic'] as const;
    base.languages = obj.languages
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((l) => {
        const rawLevel = String(l.proficiency ?? 'Professional');
        const matched = allowedLevels.find((lvl) => lvl.toLowerCase() === rawLevel.toLowerCase()) ?? 'Professional';
        return {
          id: createId('lang'),
          name: String(l.name ?? '').trim(),
          proficiency: matched,
        };
      })
      .filter((l) => l.name);
  }

  if (Array.isArray(obj.awards)) {
    base.awards = obj.awards
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((a) => ({
        id: createId('awd'),
        title: String(a.title ?? '').trim(),
        issuer: String(a.issuer ?? '').trim(),
        year: String(a.year ?? '').trim(),
        description: String(a.description ?? '').trim(),
      }));
  }

  if (Array.isArray(obj.internships)) {
    base.internships = obj.internships
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((i) => ({
        id: createId('int'),
        company: String(i.company ?? '').trim(),
        role: String(i.role ?? '').trim(),
        startDate: String(i.startDate ?? '').trim(),
        endDate: String(i.endDate ?? '').trim(),
        summary: String(i.summary ?? '').trim(),
        achievements: Array.isArray(i.achievements) ? i.achievements.map((x) => String(x).trim()).filter(Boolean) : [],
      }));
  }

  if (Array.isArray(obj.volunteer)) {
    base.volunteer = obj.volunteer
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((v) => ({
        id: createId('vol'),
        organization: String(v.organization ?? '').trim(),
        role: String(v.role ?? '').trim(),
        dates: String(v.dates ?? '').trim(),
        description: String(v.description ?? '').trim(),
      }));
  }

  if (Array.isArray(obj.publications)) {
    base.publications = obj.publications
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((p) => ({
        id: createId('pub'),
        type: /interest/i.test(String(p.type ?? '')) ? 'Interest' : 'Publication',
        title: String(p.title ?? '').trim(),
        venueOrContext: String(p.venueOrContext ?? '').trim(),
        year: String(p.year ?? '').trim(),
        url: String(p.url ?? '').trim(),
      }));
  }

  if (Array.isArray(obj.strengths)) {
    base.strengths = obj.strengths
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((s) => ({
        id: createId('str'),
        title: String(s.title ?? '').trim(),
        description: String(s.description ?? '').trim(),
      }))
      .filter((s) => s.title || s.description);
  }

  if (Array.isArray(obj.myTime)) {
    base.myTime = obj.myTime
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((m) => ({
        id: createId('mt'),
        label: String(m.label ?? '').trim(),
        percentage: Math.max(0, Math.min(100, Number(m.percentage) || 0)),
      }))
      .filter((m) => m.label);
  }

  if (Array.isArray(obj.books)) {
    base.books = obj.books
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((b) => ({
        id: createId('bk'),
        title: String(b.title ?? '').trim(),
        authorOrProvider: String(b.authorOrProvider ?? '').trim(),
        type: (/course/i.test(String(b.type ?? '')) ? 'Course' : 'Book') as 'Book' | 'Course',
      }))
      .filter((b) => b.title);
  }

  return base;
}

const HEADING_PATTERNS: Array<{ key: string; regex: RegExp }> = [
  { key: 'summary', regex: /^(professional\s+)?(summary|profile|objective|about(\s+me)?)$/i },
  { key: 'experience', regex: /^(work\s+|professional\s+)?(experience|employment(\s+history)?|career\s+history)$/i },
  { key: 'education', regex: /^(education|academic(\s+background)?|qualifications)$/i },
  { key: 'skills', regex: /^(technical\s+|core\s+|key\s+)?(skills|competencies|technologies|tech\s+stack)$/i },
  { key: 'projects', regex: /^(projects|selected\s+projects|portfolio)$/i },
  { key: 'certifications', regex: /^(certifications?|licenses?\s*(&|and)?\s*certifications?)$/i },
  { key: 'languages', regex: /^(languages?)$/i },
  { key: 'awards', regex: /^(awards?(\s*(&|and)\s*achievements?)?|honors?|achievements?)$/i },
  { key: 'internships', regex: /^(internships?|fellowships?)$/i },
  { key: 'volunteer', regex: /^(volunteer(\s+experience|\s+work)?|community)$/i },
  { key: 'publications', regex: /^(publications?(\s*(&|and)\s*interests?)?|interests?)$/i },
];

/**
 * Deterministic offline fallback parser that extracts contact details,
 * summary, section blocks, skills, and bullet lists without any external AI call.
 */
export function parseRawTextLocally(rawText: string): {
  content: ResumeContent;
  missingFacts: string[];
} {
  const content = createEmptyContent();
  const lines = rawText
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract contact primitives reliably with regex
  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = rawText.match(/(\+?\d{1,3}[\s.-]?)?(\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s,;)]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,;)]+/i);

  content.personal.email = emailMatch?.[0] ?? '';
  content.personal.phone = phoneMatch?.[0]?.trim() ?? '';
  content.personal.linkedin = linkedinMatch?.[0] ?? '';
  content.personal.github = githubMatch?.[0] ?? '';

  // Partition lines into sections based on recognized headings
  const sections = new Map<string, string[]>();
  let activeKey = 'header';
  sections.set(activeKey, []);

  for (const line of lines) {
    const cleanHeading = line.replace(/[:\-–—_]+$/g, '').trim();
    const matched = HEADING_PATTERNS.find((h) => h.regex.test(cleanHeading));
    if (matched) {
      activeKey = matched.key;
      if (!sections.has(activeKey)) sections.set(activeKey, []);
      continue;
    }
    sections.get(activeKey)!.push(line);
  }

  const headerLines = (sections.get('header') ?? []).filter(
    (l) => !l.includes('@') && !/linkedin\.com|github\.com/i.test(l)
  );
  if (headerLines[0] && headerLines[0].length <= 60) {
    content.personal.fullName = headerLines[0];
  }
  if (headerLines[1] && headerLines[1].length <= 80 && !/\d{4}/.test(headerLines[1])) {
    content.personal.title = headerLines[1];
  }

  const summaryLines = sections.get('summary') ?? [];
  if (summaryLines.length > 0) {
    content.summary = summaryLines.join(' ').slice(0, 800);
  }

  const skillLines = sections.get('skills') ?? [];
  if (skillLines.length > 0) {
    const parsedSkills = skillLines
      .join(', ')
      .split(/[,|•·;]+/)
      .map((s) => s.replace(/^[A-Za-z\s]+:\s*/, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 40);
    content.skills.technical = Array.from(new Set(parsedSkills)).slice(0, 24);
  }

  const expLines = sections.get('experience') ?? [];
  if (expLines.length > 0) {
    const bullets = expLines.filter((l) => /^[•\-\*–]/.test(l)).map((l) => l.replace(/^[•\-\*–]\s*/, '').trim());
    const nonBullets = expLines.filter((l) => !/^[•\-\*–]/.test(l));
    content.experience.push({
      id: createId('exp'),
      position: nonBullets[0]?.slice(0, 80) ?? 'Role (verify title)',
      company: nonBullets[1]?.slice(0, 80) ?? '',
      location: '',
      startDate: '',
      endDate: '',
      current: /present|current/i.test(expLines.join(' ')),
      responsibilities: nonBullets.slice(2, 5).join(' '),
      achievements: bullets.slice(0, 8),
    });
  }

  const eduLines = sections.get('education') ?? [];
  if (eduLines.length > 0) {
    const yearMatch = eduLines.join(' ').match(/\b(19|20)\d{2}\b/);
    content.education.push({
      id: createId('edu'),
      institution: eduLines[0]?.slice(0, 100) ?? '',
      degree: eduLines[1]?.slice(0, 100) ?? '',
      fieldOfStudy: '',
      graduationYear: yearMatch?.[0] ?? '',
      grade: '',
      notes: eduLines.slice(2).join(' ').slice(0, 200),
    });
  }

  const projLines = sections.get('projects') ?? [];
  if (projLines.length > 0) {
    content.projects.push({
      id: createId('proj'),
      name: projLines[0]?.slice(0, 80) ?? 'Project',
      description: projLines.slice(1, 4).join(' '),
      technologies: [],
      link: '',
      highlights: projLines.filter((l) => /^[•\-\*]/.test(l)).map((l) => l.replace(/^[•\-\*]\s*/, '')),
    });
  }

  const certLines = sections.get('certifications') ?? [];
  certLines.slice(0, 6).forEach((l) => {
    const yr = l.match(/\b(19|20)\d{2}\b/)?.[0] ?? '';
    content.certifications.push({
      id: createId('cert'),
      name: l.replace(/^[•\-\*]\s*/, '').slice(0, 100),
      issuer: '',
      year: yr,
      credentialUrl: '',
    });
  });

  const langLines = sections.get('languages') ?? [];
  langLines
    .join(', ')
    .split(/[,|•·;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 30)
    .slice(0, 6)
    .forEach((name) => {
      content.languages.push({ id: createId('lang'), name, proficiency: 'Professional' });
    });

  const awardLines = sections.get('awards') ?? [];
  awardLines.slice(0, 5).forEach((l) => {
    content.awards.push({
      id: createId('awd'),
      title: l.replace(/^[•\-\*]\s*/, '').slice(0, 100),
      issuer: '',
      year: l.match(/\b(19|20)\d{2}\b/)?.[0] ?? '',
      description: '',
    });
  });

  const missingFacts: string[] = [];
  if (!content.personal.fullName) missingFacts.push('Full name could not be identified confidently.');
  if (!content.personal.email) missingFacts.push('No email address detected.');
  if (!content.personal.location) missingFacts.push('Location/city not found—add manually if desired.');
  if (!content.summary) missingFacts.push('Professional summary section missing or unlabeled.');
  if (content.experience.length === 0) missingFacts.push('No Work Experience heading detected—verify raw text or run AI extraction.');
  if (content.education.length === 0) missingFacts.push('No Education heading detected.');
  missingFacts.push('Tip: Local parsing preserves exact raw text offline; enable AI Extraction for multi-role date & bullet separation.');

  return { content, missingFacts };
}

/**
 * Deterministic local fallback for all 8 independent enhancement actions.
 */
export function runLocalEnhancement(options: {
  action: EnhancementAction;
  content: ResumeContent;
  jobDescription?: string;
}): { suggestions: GranularSuggestion[]; summary: string; missingFacts: string[] } {
  const { action, content, jobDescription = '' } = options;
  const suggestions: GranularSuggestion[] = [];
  const missingFacts: string[] = [];

  const tightenText = (txt: string) =>
    txt
      .replace(/\bresponsible for managing\b/gi, 'Managed')
      .replace(/\bresponsible for\b/gi, 'Owned')
      .replace(/\bworked on\b/gi, 'Delivered')
      .replace(/\bhelped with\b/gi, 'Supported')
      .replace(/\bassisted with\b/gi, 'Contributed to')
      .replace(/\s+/g, ' ')
      .trim();

  switch (action) {
    case 'improve_summary': {
      const cleaned = tightenText(content.summary);
      if (cleaned && cleaned !== content.summary) {
        suggestions.push({
          id: createId('sug'),
          section: 'summary',
          label: 'Tighten summary phrasing',
          original: content.summary,
          proposed: cleaned,
          reason: 'Replaces passive wording with concise action language without adding new facts.',
          status: 'pending',
        });
      } else {
        const skills = [...content.skills.technical, ...content.skills.industry].slice(0, 4).join(', ');
        const draft = [
          `${content.personal.title || 'Professional'} focused on reliable execution and clear cross-functional delivery.`,
          skills ? `Core capabilities include ${skills}.` : '',
        ]
          .filter(Boolean)
          .join(' ');
        suggestions.push({
          id: createId('sug'),
          section: 'summary',
          label: 'Grounded summary draft',
          original: content.summary,
          proposed: draft,
          reason: 'Assembled directly from your title and skills list.',
          status: 'pending',
        });
      }
      break;
    }

    case 'rewrite_experience': {
      content.experience.forEach((exp, idx) => {
        const joined = [exp.responsibilities, ...exp.achievements].filter(Boolean).join('\n');
        const improved = joined.split('\n').map(tightenText).join('\n');
        if (improved && improved !== joined) {
          suggestions.push({
            id: createId('sug'),
            section: 'experience',
            label: `${exp.position || 'Role'} at ${exp.company || 'Company'}`,
            original: joined,
            proposed: improved,
            reason: 'Replaced passive lead-ins ("responsible for", "worked on") with stronger verbs.',
            itemIndex: idx,
            status: 'pending',
          });
        }
      });
      if (suggestions.length === 0) {
        suggestions.push({
          id: createId('sug'),
          section: 'ats',
          label: 'Experience phrasing check',
          original: '',
          proposed: 'No common passive lead-ins detected. Add real metrics (%, scope, or timeline) where verifiable.',
          reason: 'Deterministic local check complete.',
          status: 'pending',
        });
      }
      break;
    }

    case 'improve_projects': {
      content.projects.forEach((proj, idx) => {
        const improved = tightenText(proj.description);
        if (improved && improved !== proj.description) {
          suggestions.push({
            id: createId('sug'),
            section: 'projects',
            label: proj.name || `Project ${idx + 1}`,
            original: proj.description,
            proposed: improved,
            reason: 'Tightened wording while preserving project technologies and facts.',
            itemIndex: idx,
            status: 'pending',
          });
        }
      });
      if (suggestions.length === 0) {
        suggestions.push({
          id: createId('sug'),
          section: 'ats',
          label: 'Project description check',
          original: '',
          proposed: 'Consider stating the problem solved, tech stack, and any real user/performance outcome for each project.',
          reason: 'No passive phrasing issues found locally.',
          status: 'pending',
        });
      }
      break;
    }

    case 'correct_grammar': {
      const cleanedSum = tightenText(content.summary);
      if (content.summary && cleanedSum !== content.summary) {
        suggestions.push({
          id: createId('sug'),
          section: 'grammar',
          label: 'Summary grammar cleanup',
          original: content.summary,
          proposed: cleanedSum,
          reason: 'Normalized spacing and replaced passive phrases.',
          status: 'pending',
        });
      }
      break;
    }

    case 'suggest_skills':
    case 'optimize_jd':
    case 'ats_recommendations': {
      const report = analyzeResumeATS(content, createDefaultDesign(), DEFAULT_SECTION_ORDER, [], jobDescription);
      if (action === 'suggest_skills' && report.missingKeywords.length > 0) {
        suggestions.push({
          id: createId('sug'),
          section: 'skills',
          label: 'Unmatched posting keywords (verify before adding)',
          original: content.skills.technical.join(', '),
          proposed: report.missingKeywords.slice(0, 8).join(', '),
          reason: 'Extracted from your supplied job description. Add only skills you genuinely possess.',
          status: 'pending',
        });
      } else {
        report.recommendations.slice(0, 5).forEach((rec, i) => {
          suggestions.push({
            id: createId('sug'),
            section: 'ats',
            label: `Recommendation ${i + 1}`,
            original: '',
            proposed: rec,
            reason: `Advisory ATS score: ${report.overallScore}/100`,
            status: 'pending',
          });
        });
      }
      break;
    }

    case 'identify_missing': {
      if (!content.personal.email) missingFacts.push('Email address is missing.');
      if (!content.personal.phone) missingFacts.push('Phone number is missing.');
      if (!content.summary) missingFacts.push('Professional summary is empty.');
      if (content.experience.length === 0) missingFacts.push('No work experience entries listed.');
      if (content.experience.some((e) => !e.startDate || !e.endDate)) {
        missingFacts.push('One or more work roles are missing start or end dates.');
      }
      if (content.education.length === 0) missingFacts.push('Education section is empty.');
      if (content.skills.technical.length + content.skills.soft.length + content.skills.industry.length < 5) {
        missingFacts.push('List at least 5 relevant skills for clarity.');
      }
      missingFacts.forEach((m, i) => {
        suggestions.push({
          id: createId('sug'),
          section: 'missing',
          label: `Missing detail ${i + 1}`,
          original: '',
          proposed: m,
          reason: 'Supply real information—never invent dates or qualifications.',
          status: 'pending',
        });
      });
      break;
    }
  }

  return {
    suggestions,
    summary: `Generated ${suggestions.length} local deterministic item(s) without consuming AI tokens.`,
    missingFacts,
  };
}
