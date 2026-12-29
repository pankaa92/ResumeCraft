import type { ATSAnalysisResult, ATSCategoryResult, ResumeContent, ResumeDesign, SectionKey } from '../types/resume';
import { SECTION_META, TEMPLATES } from './defaults';

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'along', 'among', 'and', 'another', 'around',
  'because', 'before', 'below', 'between', 'both', 'build', 'building', 'candidate', 'company',
  'could', 'deliver', 'during', 'each', 'ensure', 'environment', 'every', 'experience', 'following',
  'from', 'great', 'have', 'having', 'help', 'ideal', 'including', 'into', 'join', 'large',
  'like', 'looking', 'make', 'more', 'most', 'must', 'need', 'needs', 'other', 'our', 'over',
  'part', 'people', 'plus', 'position', 'preferred', 'qualifications', 'related', 'required',
  'requirements', 'responsibilities', 'role', 'same', 'should', 'similar', 'some', 'strong',
  'such', 'team', 'teams', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'time', 'tools', 'using', 'very', 'well', 'were', 'what', 'when', 'where',
  'which', 'while', 'will', 'with', 'within', 'without', 'work', 'working', 'would', 'year',
  'years', 'your', 'you',
]);

const WEAK_PHRASES = [
  'responsible for',
  'helped with',
  'worked on',
  'assisted with',
  'duties included',
  'tasked with',
  'in charge of',
];

function flattenResumeText(content: ResumeContent): string {
  const parts: string[] = [
    content.personal.fullName,
    content.personal.title,
    content.personal.location,
    content.summary,
    ...content.experience.flatMap((e) => [e.company, e.position, e.responsibilities, ...e.achievements]),
    ...content.education.flatMap((e) => [e.institution, e.degree, e.fieldOfStudy, e.notes]),
    ...content.skills.technical,
    ...content.skills.soft,
    ...content.skills.industry,
    ...content.projects.flatMap((p) => [p.name, p.description, ...p.technologies, ...p.highlights]),
    ...content.certifications.flatMap((c) => [c.name, c.issuer]),
    ...content.languages.map((l) => `${l.name} ${l.proficiency}`),
    ...content.awards.flatMap((a) => [a.title, a.issuer, a.description]),
    ...content.internships.flatMap((i) => [i.company, i.role, i.summary, ...i.achievements]),
    ...content.volunteer.flatMap((v) => [v.organization, v.role, v.description]),
    ...content.publications.flatMap((p) => [p.title, p.venueOrContext]),
    ...(content.strengths ?? []).flatMap((s) => [s.title, s.description]),
    ...(content.books ?? []).flatMap((b) => [b.title, b.authorOrProvider]),
  ];
  return parts.filter(Boolean).join(' ');
}

function extractJDKeywords(jobDescription: string): string[] {
  const tokens = jobDescription
    .toLowerCase()
    .replace(/[^a-z0-9+#.\-\/\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-\/]+|[.\-\/]+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  const counts = new Map<string, number>();
  for (const token of tokens) {
    if (token.length < 3 && !['go', 'ui', 'ux', 'qa', 'bi', 'ml', 'ai', 'ci', 'cd', 'js', 'ts'].includes(token)) {
      continue;
    }
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 24)
    .map(([word]) => word);
}

export function analyzeResumeATS(
  content: ResumeContent,
  design: ResumeDesign,
  sectionOrder: SectionKey[],
  hiddenSections: SectionKey[],
  jobDescription: string
): ATSAnalysisResult {
  const fullText = flattenResumeText(content);
  const fullLower = fullText.toLowerCase();
  const visible = new Set(sectionOrder.filter((s) => !hiddenSections.includes(s)));

  // 1. Contact Information (15 pts)
  let contactScore = 0;
  const contactFindings: string[] = [];
  if (content.personal.fullName.trim()) contactScore += 4;
  else contactFindings.push('Full name is missing.');
  if (/\S+@\S+\.\S+/.test(content.personal.email)) contactScore += 4;
  else contactFindings.push('Add a valid email address.');
  if (content.personal.phone.trim().length >= 7) contactScore += 3;
  else contactFindings.push('Add a phone number for recruiter callbacks.');
  if (content.personal.location.trim()) contactScore += 2;
  else contactFindings.push('Consider including city and region or "Remote".');
  if (content.personal.linkedin.trim() || content.personal.portfolio.trim() || content.personal.github.trim()) {
    contactScore += 2;
  } else {
    contactFindings.push('Adding a LinkedIn, GitHub, or portfolio link strengthens verification.');
  }

  // 2. Section Completeness (20 pts)
  let sectionScore = 0;
  const sectionFindings: string[] = [];
  if (visible.has('summary') && content.summary.trim().length >= 50) sectionScore += 5;
  else sectionFindings.push('Include a focused 2–4 sentence professional summary.');
  if (
    (visible.has('experience') && content.experience.length > 0) ||
    (visible.has('internships') && content.internships.length > 0)
  ) {
    sectionScore += 7;
  } else {
    sectionFindings.push('Add at least one work experience or internship entry.');
  }
  if (visible.has('education') && content.education.length > 0) sectionScore += 4;
  else sectionFindings.push('Add your educational background or relevant training.');
  const skillCount = content.skills.technical.length + content.skills.soft.length + content.skills.industry.length;
  if (visible.has('skills') && skillCount >= 5) sectionScore += 4;
  else sectionFindings.push('List at least 5 relevant skills grouped cleanly.');

  // 3. Keyword Alignment (25 pts)
  const jdTrimmed = jobDescription.trim();
  const jdKeywords = jdTrimmed.length >= 20 ? extractJDKeywords(jdTrimmed) : [];
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  let keywordScore = 18; // Baseline advisory when no JD is pasted
  const keywordFindings: string[] = [];

  if (jdKeywords.length > 0) {
    for (const kw of jdKeywords) {
      if (fullLower.includes(kw)) matchedKeywords.push(kw);
      else missingKeywords.push(kw);
    }
    const ratio = matchedKeywords.length / jdKeywords.length;
    keywordScore = Math.round(ratio * 25);
    keywordFindings.push(`Matched ${matchedKeywords.length} of ${jdKeywords.length} extracted job description terms.`);
    if (missingKeywords.length > 0) {
      keywordFindings.push('Only add missing terms that genuinely reflect your real experience.');
    }
  } else {
    keywordFindings.push('Paste a target job description to unlock exact keyword alignment.');
  }

  // 4. Experience Quality & Readability (20 pts)
  const bullets = [
    ...content.experience.flatMap((e) => e.achievements),
    ...content.internships.flatMap((i) => i.achievements),
    ...content.projects.flatMap((p) => p.highlights),
  ].filter((b) => b.trim().length > 0);

  const quantifiedBulletCount = bullets.filter((b) => /(\d+%|\$[\d,]+|\b\d+[kKmMbB+]?\b)/.test(b)).length;
  const weakVerbCount = WEAK_PHRASES.reduce((acc, phrase) => {
    const regex = new RegExp(`\\b${phrase}\\b`, 'gi');
    return acc + (fullText.match(regex)?.length ?? 0);
  }, 0);

  let experienceScore = 0;
  const expFindings: string[] = [];
  if (bullets.length >= 4) experienceScore += 8;
  else if (bullets.length >= 1) experienceScore += 4;
  else expFindings.push('Add concise bullet points highlighting concrete outcomes.');

  if (quantifiedBulletCount >= 2) experienceScore += 8;
  else if (quantifiedBulletCount === 1) experienceScore += 4;
  else expFindings.push('Add real, verifiable numbers (percentages, scale, or timeframes) where applicable.');

  if (weakVerbCount === 0) experienceScore += 4;
  else {
    experienceScore += Math.max(0, 4 - weakVerbCount);
    expFindings.push(`Detected ${weakVerbCount} passive phrasing match(es) such as "responsible for" or "worked on".`);
  }

  // 5. Formatting & Standard Headings (20 pts)
  let formatScore = 20;
  const formattingRisks: string[] = [];
  const formatFindings: string[] = [];

  const activeTemplate = TEMPLATES.find((t) => t.id === design.templateId);
  if (activeTemplate && !activeTemplate.atsFriendly) {
    formatScore -= 5;
    formattingRisks.push(`The ${activeTemplate.name} template uses a visual/multi-column layout; some legacy ATS parsers prefer single-column templates like Minimal ATS, Corporate, Executive, Timeline, or Ivy League.`);
  }
  if (design.showPhoto && content.personal.photoUrl) {
    formatScore -= 2;
    formattingRisks.push('Profile photos are optional in many regions and are unnecessary for US, UK, Canada, and Australia ATS portals.');
  }
  if (design.fontSize === 'compact') {
    formatScore -= 1;
    formattingRisks.push('Compact body sizing may reduce readability for hiring managers scanning on paper or tablets.');
  }
  if (!fullText.trim()) {
    formatScore = 4;
  }

  const wordCount = fullText.trim() ? fullText.trim().split(/\s+/).length : 0;
  const sentences = fullText.split(/[.!?]+/).filter((s) => s.trim().length > 3);
  const avgSentenceLength = sentences.length > 0 ? Math.round(wordCount / sentences.length) : 0;
  if (wordCount > 950) {
    formatScore -= 2;
    formattingRisks.push('Resume exceeds 950 words; verify that multi-page content stays relevant and scannable.');
  } else if (wordCount < 120 && wordCount > 0) {
    formatScore -= 2;
    formattingRisks.push('Resume content is brief (under 120 words). Consider expanding key responsibilities.');
  }

  const standardHeadings = Array.from(visible).map((k) => SECTION_META[k].label).length;
  formatFindings.push(`Using ${standardHeadings} standard, recognizable section heading(s).`);

  formatScore = Math.max(0, formatScore);

  const toStatus = (score: number, max: number): ATSCategoryResult['status'] => {
    const pct = score / max;
    if (pct >= 0.78) return 'strong';
    if (pct >= 0.5) return 'fair';
    return 'needs_work';
  };

  const categories: ATSCategoryResult[] = [
    {
      id: 'contact',
      label: 'Contact Information',
      score: contactScore,
      maxScore: 15,
      status: toStatus(contactScore, 15),
      findings: contactFindings.length ? contactFindings : ['All essential contact fields are complete and parseable.'],
      action: contactFindings[0] ?? 'Keep contact info placed in the primary document body.',
    },
    {
      id: 'sections',
      label: 'Section Completeness',
      score: sectionScore,
      maxScore: 20,
      status: toStatus(sectionScore, 20),
      findings: sectionFindings.length ? sectionFindings : ['Core resume sections are present and balanced.'],
      action: sectionFindings[0] ?? 'Review section order so your strongest evidence leads.',
    },
    {
      id: 'keywords',
      label: 'Job Description Keywords',
      score: keywordScore,
      maxScore: 25,
      status: toStatus(keywordScore, 25),
      findings: keywordFindings,
      action:
        missingKeywords.length > 0
          ? `Review missing terms like "${missingKeywords.slice(0, 3).join('", "')}" and incorporate only those you genuinely have.`
          : 'Paste a specific job description to compare exact terminology.',
    },
    {
      id: 'experience',
      label: 'Experience & Impact Phrasing',
      score: experienceScore,
      maxScore: 20,
      status: toStatus(experienceScore, 20),
      findings: expFindings.length ? expFindings : ['Strong active phrasing with quantified results.'],
      action: expFindings[0] ?? 'Continue pairing each key bullet with clear scope or outcomes.',
    },
    {
      id: 'formatting',
      label: 'Formatting & Parseability',
      score: formatScore,
      maxScore: 20,
      status: toStatus(formatScore, 20),
      findings: formattingRisks.length ? [...formatFindings, ...formattingRisks] : [...formatFindings, 'No structural ATS formatting risks detected.'],
      action: formattingRisks[0] ?? 'Export as A4 or US Letter PDF with selectable vector text.',
    },
  ];

  const overallScore = categories.reduce((sum, c) => sum + c.score, 0);

  const recommendations = [
    ...contactFindings,
    ...sectionFindings,
    ...expFindings,
    ...(missingKeywords.length > 0
      ? [`Consider reflecting genuine experience with: ${missingKeywords.slice(0, 6).join(', ')}.`]
      : []),
    ...formattingRisks,
  ].slice(0, 8);

  return {
    overallScore,
    disclaimer:
      'Advisory heuristic only. Automated parsing scores vary across employer systems and never guarantee ATS acceptance, recruiter review, or interview selection.',
    categories,
    matchedKeywords,
    missingKeywords,
    recommendations:
      recommendations.length > 0
        ? recommendations
        : ['Your resume covers essential structure and formatting fundamentals. Tailor wording to each specific application.'],
    formattingRisks,
    readabilityStats: {
      wordCount,
      avgSentenceLength,
      bulletCount: bullets.length,
      quantifiedBulletCount,
      weakVerbCount,
    },
    analyzedAt: new Date().toISOString(),
  };
}
