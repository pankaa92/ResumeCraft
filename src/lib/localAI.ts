import type { AIResultPayload, AITaskType, ResumeContent } from '../types/resume';
import { analyzeResumeATS } from './atsAnalyzer';
import { createDefaultDesign, DEFAULT_SECTION_ORDER } from './defaults';

function cleanWeakPhrasing(text: string): { cleaned: string; edits: string[] } {
  const edits: string[] = [];
  let cleaned = text.replace(/\s+/g, ' ').trim();

  const replacements: Array<[RegExp, string, string]> = [
    [/\bresponsible for managing\b/gi, 'Managed', 'Replaced "responsible for managing" with "Managed"'],
    [/\bresponsible for building\b/gi, 'Built', 'Replaced "responsible for building" with "Built"'],
    [/\bresponsible for\b/gi, 'Owned', 'Replaced passive "responsible for" with "Owned"'],
    [/\bworked on\b/gi, 'Delivered', 'Replaced "worked on" with "Delivered"'],
    [/\bhelped with\b/gi, 'Supported', 'Tightened "helped with" to "Supported"'],
    [/\bassisted with\b/gi, 'Contributed to', 'Tightened "assisted with" to "Contributed to"'],
    [/\bteh\b/gi, 'the', 'Corrected spelling typo "teh" → "the"'],
    [/\brecieved\b/gi, 'received', 'Corrected spelling typo "recieved" → "received"'],
    [/\bmanagment\b/gi, 'management', 'Corrected spelling typo "managment" → "management"'],
    [/\bdevelped\b/gi, 'developed', 'Corrected spelling typo "develped" → "developed"'],
  ];

  for (const [pattern, replacement, note] of replacements) {
    if (pattern.test(cleaned)) {
      cleaned = cleaned.replace(pattern, replacement);
      edits.push(note);
    }
  }

  if (cleaned && !/[.!?]$/.test(cleaned)) {
    cleaned += '.';
  }
  return { cleaned, edits };
}

/**
 * Local deterministic assistant used when AI Mode is set to Local, when offline,
 * or when the user chooses not to transmit data to an external AI provider.
 */
export function runLocalAssistant(options: {
  task: AITaskType;
  resume: ResumeContent;
  inputText?: string;
  jobDescription?: string;
  targetRole?: string;
  company?: string;
  tone?: string;
}): AIResultPayload {
  const { task, resume, inputText = '', jobDescription = '', targetRole, company, tone = 'professional' } = options;
  const role = (targetRole || resume.personal.title || 'professional').trim();
  const skillsFlat = [
    ...resume.skills.technical,
    ...resume.skills.industry,
    ...resume.skills.soft,
  ].slice(0, 6);
  const latestExp = resume.experience[0];
  const latestEdu = resume.education[0];

  switch (task) {
    case 'summary': {
      const skillSentence =
        skillsFlat.length > 0 ? `Core strengths include ${skillsFlat.join(', ')}.` : '';
      const expSentence = latestExp
        ? `Most recently served as ${latestExp.position} at ${latestExp.company}${latestExp.responsibilities ? `, focusing on ${latestExp.responsibilities.replace(/\.$/, '')}` : ''}.`
        : latestEdu
        ? `Completed ${latestEdu.degree}${latestEdu.fieldOfStudy ? ` in ${latestEdu.fieldOfStudy}` : ''} at ${latestEdu.institution}.`
        : '';
      const content = [
        `${role} focused on delivering dependable, well-structured work.`,
        expSentence,
        skillSentence,
      ]
        .filter(Boolean)
        .join(' ');
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content,
        suggestions: [
          `Add your years of experience if you want a seniority anchor (e.g., "with X years of experience").`,
          `Mention one real, verified project outcome or team scope to sharpen differentiation.`,
        ],
        missingFacts: [
          ...(latestExp ? [] : ['Current or most recent role and organization']),
          ...(skillsFlat.length >= 3 ? [] : ['Your top 3–5 verified technical or domain skills']),
          'One measurable achievement you are comfortable sharing',
        ],
        inputTokens: 0,
        outputTokens: 0,
        note: 'Generated locally without sending any personal data to an external AI API.',
      };
    }

    case 'enhance_experience':
    case 'grammar': {
      const { cleaned, edits } = cleanWeakPhrasing(inputText || latestExp?.responsibilities || '');
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: cleaned || 'Enter text in the editor field first to run local cleanup.',
        suggestions: edits.length ? edits : ['No common passive phrasing or spelling typos detected.'],
        missingFacts: [
          'Optional: Add real team size, user count, or timeframe if accurate for this role.',
        ],
        inputTokens: 0,
        outputTokens: 0,
        note: 'Processed locally using deterministic grammar and active-verb rules.',
      };
    }

    case 'project_description': {
      const firstProj = resume.projects[0];
      const base = inputText.trim() || firstProj?.description || '';
      const tech = firstProj?.technologies?.length ? ` Built with ${firstProj.technologies.join(', ')}.` : '';
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: `${cleanWeakPhrasing(base).cleaned || 'Add a short factual description of what you built.'}${tech}`,
        suggestions: [
          'State the core problem the project solved in the first sentence.',
          'List the exact languages, frameworks, or methods you actually used.',
        ],
        missingFacts: ['Who used the project or what measurable outcome it reached (if any).'],
        inputTokens: 0,
        outputTokens: 0,
        note: 'Generated locally from your project facts.',
      };
    }

    case 'skills': {
      const jdAnalysis = analyzeResumeATS(resume, createDefaultDesign(), DEFAULT_SECTION_ORDER, [], jobDescription);
      const candidates = jdAnalysis.missingKeywords.slice(0, 10);
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: candidates.length
          ? 'Review these terms extracted from your pasted job description. Add only skills you genuinely possess.'
          : 'Paste a job description to extract unmentioned skill terms locally.',
        suggestions: candidates,
        missingFacts: ['Confirm which of the suggested terms reflect hands-on experience.'],
        inputTokens: 0,
        outputTokens: 0,
        note: 'Extracted locally using keyword frequency matching.',
      };
    }

    case 'jd_analysis':
    case 'keyword_match':
    case 'ats_recommendations':
    case 'review': {
      const report = analyzeResumeATS(resume, createDefaultDesign(), DEFAULT_SECTION_ORDER, [], jobDescription);
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: `Local advisory score: ${report.overallScore}/100 across ${report.categories.length} checks. Matched ${report.matchedKeywords.length} job description term(s). ${report.disclaimer}`,
        suggestions: report.recommendations,
        missingFacts: report.missingKeywords.slice(0, 6).map((k) => `Verify real experience with "${k}"`),
        inputTokens: 0,
        outputTokens: 0,
        note: 'Analyzed locally without consuming AI tokens.',
      };
    }

    case 'cover_letter': {
      const name = resume.personal.fullName || '[Your Name]';
      const targetCompany = company?.trim() || '[Company Name]';
      const greeting = `Dear Hiring Manager at ${targetCompany},`;
      const opener =
        tone === 'concise'
          ? `I am writing to apply for the ${role} position at ${targetCompany}.`
          : `I am pleased to submit my application for the ${role} role at ${targetCompany}. My background aligns closely with the practical responsibilities outlined in your posting.`;
      const body = latestExp
        ? `Most recently, as ${latestExp.position} at ${latestExp.company}, I ${latestExp.responsibilities.replace(/\.$/, '').charAt(0).toLowerCase() + latestExp.responsibilities.replace(/\.$/, '').slice(1)}.${latestExp.achievements[0] ? ` A highlight of that work was: ${latestExp.achievements[0]}` : ''}`
        : `I bring hands-on preparation in ${skillsFlat.join(', ') || '[your core skills]'} and a steady commitment to clear, reliable execution.`;
      const closer = `I would welcome the chance to discuss how my background can contribute to ${targetCompany}. Thank you for your time and consideration.\n\nSincerely,\n${name}`;
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: `${greeting}\n\n${opener}\n\n${body}\n\n${closer}`,
        suggestions: [
          'Replace bracketed placeholders with one verified reason you are interested in this specific company.',
          'Check that the role title and hiring manager name match the job posting.',
        ],
        missingFacts: [
          company ? '' : 'Target company name',
          'Specific reason this organization or team appeals to you',
        ].filter(Boolean),
        inputTokens: 0,
        outputTokens: 0,
        note: 'Drafted locally from your saved resume fields.',
      };
    }

    case 'interview_questions': {
      const questions = [
        `Walk me through your most impactful project or responsibility in your role${latestExp ? ` at ${latestExp.company}` : ''}.`,
        `How do you prioritize work when multiple deadlines compete?`,
        ...skillsFlat.slice(0, 3).map((s) => `Describe a real problem you solved using ${s}. What trade-offs did you evaluate?`),
        `Tell me about a time a technical or product decision didn't go as planned. How did you adapt?`,
      ];
      return {
        task,
        source: 'local',
        model: 'deterministic-local',
        cached: true,
        content: `Prepared ${questions.length} tailored practice questions based on your listed role and skills.`,
        suggestions: questions,
        missingFacts: ['Prepare one concise STAR story (Situation, Task, Action, Result) per question.'],
        inputTokens: 0,
        outputTokens: 0,
        note: 'Generated locally without external API usage.',
      };
    }
  }
}
