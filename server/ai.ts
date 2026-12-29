import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

export type ServerAITask =
  | 'summary'
  | 'enhance_experience'
  | 'project_description'
  | 'skills'
  | 'grammar'
  | 'jd_analysis'
  | 'keyword_match'
  | 'ats_recommendations'
  | 'review'
  | 'cover_letter'
  | 'interview_questions';

export interface AIOrchestrationRequest {
  task: ServerAITask;
  inputText?: string;
  jobDescription?: string;
  targetRole?: string;
  company?: string;
  tone?: string;
  resumeExcerpt?: Record<string, unknown>;
}

export interface AIOrchestrationResponse {
  task: ServerAITask;
  source: 'gemini';
  model: string;
  cached: boolean;
  content: string;
  suggestions: string[];
  missingFacts: string[];
  inputTokens: number;
  outputTokens: number;
}

interface CacheEntry {
  expiresAt: number;
  response: Omit<AIOrchestrationResponse, 'cached'>;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const responseCache = new Map<string, CacheEntry>();

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function buildCacheKey(req: AIOrchestrationRequest): string {
  const payload = JSON.stringify({
    task: req.task,
    inputText: (req.inputText ?? '').trim(),
    jobDescription: (req.jobDescription ?? '').trim().slice(0, 3000),
    targetRole: (req.targetRole ?? '').trim(),
    company: (req.company ?? '').trim(),
    tone: (req.tone ?? '').trim(),
    resumeExcerpt: req.resumeExcerpt ?? {},
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function pruneCache(): void {
  const now = Date.now();
  for (const [key, entry] of responseCache.entries()) {
    if (entry.expiresAt < now) {
      responseCache.delete(key);
    }
  }
  if (responseCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) {
      responseCache.delete(oldestKey);
    }
  }
}

function buildTaskPrompt(req: AIOrchestrationRequest): string {
  const excerptJson = req.resumeExcerpt ? JSON.stringify(req.resumeExcerpt).slice(0, 5000) : '{}';
  const input = (req.inputText ?? '').trim().slice(0, 4000);
  const jd = (req.jobDescription ?? '').trim().slice(0, 4000);
  const role = (req.targetRole ?? '').trim().slice(0, 120);
  const company = (req.company ?? '').trim().slice(0, 120);
  const tone = (req.tone ?? 'professional').trim().slice(0, 40);

  switch (req.task) {
    case 'summary':
      return `Task: Write a concise 2-4 sentence professional resume summary tailored for "${role || 'the user target role'}".
Only use verified facts from this excerpt:
${excerptJson}
Optional draft/notes: ${input}
Return strictly grounded prose in "content", 2 concise alternate phrasing options in "suggestions", and any missing facts needed to sharpen the summary (like target industry, key metric, or years of experience) in "missingFacts".`;

    case 'enhance_experience':
      return `Task: Improve and tighten the following work experience description/bullets without inventing any numbers, employers, tools, or outcomes.
Target role: ${role || 'General'}
Original text:
${input}
Return the polished rewrite in "content", up to 3 improved bullet alternatives in "suggestions", and list facts the user could add (e.g., team size, % metric, scope) in "missingFacts".`;

    case 'project_description':
      return `Task: Write a crisp, impact-oriented resume project description using ONLY the facts provided below.
Project details:
${input}
Relevant excerpt: ${excerptJson}
Return a 2-sentence description in "content", 2-3 crisp bullet points in "suggestions", and missing specifics (architecture, measurable result, users) in "missingFacts".`;

    case 'skills':
      return `Task: Suggest relevant skills to consider verifying and adding based on the user's real resume context and target job description. Do not claim the user already has unmentioned skills—frame them as suggestions to verify.
Resume context: ${excerptJson}
Target role: ${role}
Job description: ${jd}
Return a short advisory note in "content", 6-12 relevant candidate skills in "suggestions", and any clarifying questions in "missingFacts".`;

    case 'grammar':
      return `Task: Proofread and correct grammar, spelling, punctuation, and passive phrasing in the text below while keeping the author's exact factual meaning intact.
Text:
${input}
Return the corrected text in "content", specific edits explained briefly in "suggestions", and empty or clarifying questions in "missingFacts".`;

    case 'jd_analysis':
      return `Task: Analyze this job description and extract core requirements, priority responsibilities, and key terminology.
Job description:
${jd}
Return a concise structured breakdown in "content", the 8-12 most important skills/keywords in "suggestions", and gaps/questions the candidate should verify in "missingFacts".`;

    case 'keyword_match':
      return `Task: Compare the user's resume excerpt against the job description and identify matched terms and genuine gaps (never advise fabricating missing qualifications).
Resume excerpt:
${excerptJson}
Job description:
${jd}
Return a factual alignment summary in "content", specific missing keywords worth addressing honestly in "suggestions", and facts to confirm in "missingFacts".`;

    case 'ats_recommendations':
      return `Task: Provide realistic, advisory ATS formatting and phrasing recommendations for this resume excerpt. Do NOT guarantee ATS passage or interviews.
Resume excerpt:
${excerptJson}
Job description (if provided): ${jd}
Return a concise advisory overview in "content", 4-6 prioritized actionable edits in "suggestions", and missing details in "missingFacts".`;

    case 'review':
      return `Task: Perform a candid, constructive senior recruiter review of this resume excerpt.
Resume excerpt:
${excerptJson}
Return a balanced 3-sentence critique in "content", 4-6 concrete improvement suggestions in "suggestions", and key missing facts/evidence in "missingFacts".`;

    case 'cover_letter':
      return `Task: Draft a tailored, grounded cover letter (${tone} tone) for the role "${role || 'Target Role'}" at "${company || 'the company'}".
Use ONLY facts present in the resume excerpt and job description below. Never invent credentials, prior employers, or metrics. Use bracketed placeholders like [specific metric] if a fact is missing.
Resume excerpt:
${excerptJson}
Job description:
${jd}
Additional notes: ${input}
Return the full ready-to-edit cover letter in "content", 2 alternate opening hooks in "suggestions", and details the user should personalize in "missingFacts".`;

    case 'interview_questions':
      return `Task: Generate thoughtful, role-specific interview preparation questions grounded in the candidate's actual resume and the target job description.
Resume excerpt:
${excerptJson}
Job description: ${jd}
Target role: ${role}
Return a short prep framing note in "content", 6-8 targeted interview questions in "suggestions", and areas where the candidate should prepare concrete metrics/stories in "missingFacts".`;
  }
}

const SYSTEM_INSTRUCTION = `You are ResumeCraft AI's careful, fact-grounded career writing assistant.
Strict rules:
1. Only write content relevant to the requested resume section or task.
2. Strictly preserve the user's real information. NEVER invent qualifications, degrees, companies, job titles, dates, metrics, certifications, or skills.
3. Whenever helpful facts are missing, ask for them in the "missingFacts" array rather than fabricating them.
4. Use crisp, professional, concrete language free of clichés and buzzwords.
5. Do not guarantee ATS acceptance, job offers, or interviews.
6. Always output valid JSON matching the requested schema.`;

let geminiClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    const err = new Error('AI provider key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or switch to Local Mode.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

export async function runHybridAI(req: AIOrchestrationRequest): Promise<AIOrchestrationResponse> {
  pruneCache();
  const cacheKey = buildCacheKey(req);
  const hit = responseCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return {
      ...hit.response,
      cached: true,
    };
  }

  const ai = getClient();
  const prompt = buildTaskPrompt(req);
  const inputTokens = estimateTokens(SYSTEM_INSTRUCTION + prompt);

  const interaction = await Promise.race([
    ai.interactions.create({
      model: DEFAULT_MODEL,
      input: prompt,
      system_instruction: SYSTEM_INSTRUCTION,
      store: false,
      response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'Main generated or revised output text strictly grounded in provided facts.',
          },
          suggestions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Alternative phrasings, keywords, bullets, or interview questions.',
          },
          missingFacts: {
            type: 'array',
            items: { type: 'string' },
            description: 'Specific factual details the user should confirm or supply rather than fabricating.',
          },
        },
        required: ['content', 'suggestions', 'missingFacts'],
      },
      },
    }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('AI request timed out. Please try again or switch to Local Mode.')), 35_000)),
  ]);

  const rawText = interaction.output_text?.trim() ?? '';
  if (!rawText) {
    throw new Error('The AI provider returned an empty response. Please try again or use Local Mode.');
  }

  let parsed: { content?: string; suggestions?: unknown[]; missingFacts?: unknown[] };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { content: rawText, suggestions: [], missingFacts: [] };
  }

  const result: Omit<AIOrchestrationResponse, 'cached'> = {
    task: req.task,
    source: 'gemini',
    model: DEFAULT_MODEL,
    content: typeof parsed.content === 'string' ? parsed.content.trim() : '',
    suggestions: Array.isArray(parsed.suggestions)
      ? parsed.suggestions.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
      : [],
    missingFacts: Array.isArray(parsed.missingFacts)
      ? parsed.missingFacts.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [],
    inputTokens,
    outputTokens: estimateTokens(rawText),
  };

  responseCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    response: result,
  });

  return {
    ...result,
    cached: false,
  };
}

export interface AIExtractResult {
  extractedText: string;
  usedOcr: boolean;
  model: string;
  inputTokens: number;
  outputTokens: number;
  content: Record<string, unknown>;
  missingFacts: string[];
  extractionNotes: string[];
}

const EXTRACTION_SYSTEM = `You are a high-precision resume parser.
Rules:
1. Extract ONLY facts explicitly present in the provided resume text or document image.
2. NEVER invent, guess, or embellish employers, dates, degrees, GPAs, locations, emails, phone numbers, skills, or metrics.
3. Leave unknown fields as empty strings "" or empty arrays [].
4. Preserve original wording in responsibilities, achievements, and project descriptions.
5. Put any gaps (e.g., missing email, missing dates, missing summary, unreadable text) into "missingFacts".
6. Return valid JSON matching the requested schema.`;

export async function extractResumeWithAI(options: {
  rawText?: string;
  pdfBuffer?: Buffer;
  useOcr: boolean;
}): Promise<AIExtractResult> {
  const ai = getClient();
  const useMultimodal = Boolean(options.useOcr && options.pdfBuffer && options.pdfBuffer.length > 0);

  const schemaExample = useMultimodal
    ? `{
  "extractedText": "verbatim text from document",
  "content": {
    "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "linkedin": "", "github": "", "portfolio": "" },
    "summary": "",
    "experience": [{ "company": "", "position": "", "location": "", "startDate": "", "endDate": "", "current": false, "responsibilities": "", "achievements": [] }],
    "education": [{ "institution": "", "degree": "", "fieldOfStudy": "", "graduationYear": "", "grade": "", "notes": "" }],
    "skills": { "technical": [], "soft": [], "industry": [] },
    "projects": [{ "name": "", "description": "", "technologies": [], "link": "", "highlights": [] }],
    "certifications": [{ "name": "", "issuer": "", "year": "", "credentialUrl": "" }],
    "languages": [{ "name": "", "proficiency": "Professional" }],
    "awards": [{ "title": "", "issuer": "", "year": "", "description": "" }],
    "internships": [{ "company": "", "role": "", "startDate": "", "endDate": "", "summary": "", "achievements": [] }],
    "volunteer": [{ "organization": "", "role": "", "dates": "", "description": "" }],
    "publications": [{ "type": "Publication", "title": "", "venueOrContext": "", "year": "", "url": "" }]
  },
  "missingFacts": [],
  "extractionNotes": []
}`
    : `{
  "content": {
    "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "linkedin": "", "github": "", "portfolio": "" },
    "summary": "",
    "experience": [{ "company": "", "position": "", "location": "", "startDate": "", "endDate": "", "current": false, "responsibilities": "", "achievements": [] }],
    "education": [{ "institution": "", "degree": "", "fieldOfStudy": "", "graduationYear": "", "grade": "", "notes": "" }],
    "skills": { "technical": [], "soft": [], "industry": [] },
    "projects": [{ "name": "", "description": "", "technologies": [], "link": "", "highlights": [] }],
    "certifications": [{ "name": "", "issuer": "", "year": "", "credentialUrl": "" }],
    "languages": [{ "name": "", "proficiency": "Professional" }],
    "awards": [{ "title": "", "issuer": "", "year": "", "description": "" }],
    "internships": [{ "company": "", "role": "", "startDate": "", "endDate": "", "summary": "", "achievements": [] }],
    "volunteer": [{ "organization": "", "role": "", "dates": "", "description": "" }],
    "publications": [{ "type": "Publication", "title": "", "venueOrContext": "", "year": "", "url": "" }]
  },
  "missingFacts": [],
  "extractionNotes": []
}`;

  const instructionText = useMultimodal
    ? `Perform accurate OCR on this scanned/image-based PDF resume. Transcribe readable text into "extractedText", and map ONLY explicitly visible facts into "content". Never invent missing data. Return ONLY valid JSON matching this shape:\n${schemaExample}`
    : `Parse the resume text below into structured JSON. Map ONLY explicitly stated facts into "content". Leave missing fields empty and omit empty optional arrays. Return ONLY valid JSON matching this shape:\n${schemaExample}\n\nRESUME TEXT:\n${(options.rawText ?? '').slice(0, 20000)}`;

  const inputPayload = useMultimodal
    ? [
        {
          type: 'document' as const,
          mime_type: 'application/pdf',
          data: options.pdfBuffer!.toString('base64'),
        },
        {
          type: 'text' as const,
          text: instructionText,
        },
      ]
    : instructionText;

  const timeoutErr = new Error('AI extraction timed out. Try again or continue with the offline Local Parser.');
  (timeoutErr as Error & { statusCode?: number }).statusCode = 504;

  const interaction = await Promise.race([
    ai.interactions.create({
      model: DEFAULT_MODEL,
      input: inputPayload,
      system_instruction: EXTRACTION_SYSTEM,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
    }),
    new Promise<never>((_, reject) => setTimeout(() => reject(timeoutErr), 45_000)),
  ]);

  let rawJson = interaction.output_text?.trim() ?? '';
  if (!rawJson) {
    throw new Error('The AI extraction returned an empty result.');
  }
  rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new Error('Failed to parse structured JSON from AI extraction.');
  }

  return {
    extractedText: typeof parsed.extractedText === 'string' && parsed.extractedText.trim()
      ? parsed.extractedText.trim()
      : (options.rawText ?? ''),
    usedOcr: useMultimodal,
    model: DEFAULT_MODEL,
    inputTokens: estimateTokens(useMultimodal ? instructionText + 'pdf-doc' : instructionText),
    outputTokens: estimateTokens(rawJson),
    content: (parsed.content && typeof parsed.content === 'object') ? (parsed.content as Record<string, unknown>) : {},
    missingFacts: Array.isArray(parsed.missingFacts) ? parsed.missingFacts.map(String).filter(Boolean).slice(0, 12) : [],
    extractionNotes: Array.isArray(parsed.extractionNotes) ? parsed.extractionNotes.map(String).filter(Boolean).slice(0, 8) : [],
  };
}

export type EnhancementAction =
  | 'improve_summary'
  | 'rewrite_experience'
  | 'improve_projects'
  | 'correct_grammar'
  | 'suggest_skills'
  | 'identify_missing'
  | 'optimize_jd'
  | 'ats_recommendations';

export interface GranularSuggestion {
  id: string;
  section: 'summary' | 'experience' | 'projects' | 'skills' | 'missing' | 'ats' | 'grammar';
  label: string;
  original: string;
  proposed: string;
  reason: string;
  itemIndex?: number;
}

export async function runGranularEnhancement(options: {
  action: EnhancementAction;
  content: Record<string, unknown>;
  jobDescription?: string;
  targetRole?: string;
}): Promise<{
  suggestions: GranularSuggestion[];
  summary: string;
  missingFacts: string[];
  model: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const ai = getClient();
  const contentJson = JSON.stringify(options.content).slice(0, 12000);
  const jd = (options.jobDescription ?? '').trim().slice(0, 5000);
  const role = (options.targetRole ?? '').trim().slice(0, 120);

  const actionDirectives: Record<EnhancementAction, string> = {
    improve_summary: 'Generate 1–2 crisp, stronger options for the "summary" section only using facts present in the resume.',
    rewrite_experience: 'Rewrite each work experience description/achievements in "experience" (provide itemIndex 0, 1, ... matching the array order). Never invent metrics or employers.',
    improve_projects: 'Improve each project description in "projects" (provide itemIndex 0, 1, ... matching the array order). Keep technologies and facts accurate.',
    correct_grammar: 'Identify grammar, spelling, punctuation, or passive phrasing issues in summary/experience/projects and provide clean corrected replacements.',
    suggest_skills: 'Suggest relevant verified-to-confirm skills for "skills" based on the resume and target job description. Return comma-separated skill names in "proposed".',
    identify_missing: 'Identify missing sections, dates, metrics, or contact details the candidate should consider supplying (never fabricate them).',
    optimize_jd: 'Compare the resume carefully against the supplied job description and propose targeted, honest rewrites (summary, experience bullets, or genuine skill terms) to align phrasing.',
    ats_recommendations: 'Provide prioritized, advisory ATS formatting and keyword clarity recommendations without guaranteeing ATS passage.',
  };

  const prompt = `Action: ${options.action}
Directive: ${actionDirectives[options.action]}
Target role: ${role || 'Not specified'}
Job description: ${jd || 'None supplied'}

RESUME JSON:
${contentJson}

Return granular reviewable items in "suggestions". For editable sections (summary, experience, projects, skills, grammar), include the exact "original" text and the proposed replacement in "proposed". Keep "reason" brief and factual.`;

  const timeoutErr = new Error('AI enhancement timed out. Try again or switch to Local Mode.');
  (timeoutErr as Error & { statusCode?: number }).statusCode = 504;

  const interaction = await Promise.race([
    ai.interactions.create({
      model: DEFAULT_MODEL,
      input: prompt,
      system_instruction: SYSTEM_INSTRUCTION,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  section: {
                    type: 'string',
                    enum: ['summary', 'experience', 'projects', 'skills', 'missing', 'ats', 'grammar'],
                  },
                  label: { type: 'string' },
                  original: { type: 'string' },
                  proposed: { type: 'string' },
                  reason: { type: 'string' },
                  itemIndex: { type: 'integer' },
                },
                required: ['section', 'label', 'original', 'proposed', 'reason'],
              },
            },
            missingFacts: { type: 'array', items: { type: 'string' } },
          },
          required: ['summary', 'suggestions', 'missingFacts'],
        },
      },
    }),
    new Promise<never>((_, reject) => setTimeout(() => reject(timeoutErr), 45_000)),
  ]);

  let rawJson = interaction.output_text?.trim() ?? '';
  if (!rawJson) {
    throw new Error('AI enhancement returned an empty result.');
  }
  rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const parsed = JSON.parse(rawJson) as {
    summary?: string;
    suggestions?: Array<Record<string, unknown>>;
    missingFacts?: unknown[];
  };

  const suggestions: GranularSuggestion[] = (parsed.suggestions ?? []).slice(0, 12).map((item, idx) => ({
    id: `sug_${options.action}_${idx}_${crypto.randomBytes(3).toString('hex')}`,
    section: (['summary', 'experience', 'projects', 'skills', 'missing', 'ats', 'grammar'].includes(String(item.section))
      ? String(item.section)
      : 'ats') as GranularSuggestion['section'],
    label: String(item.label ?? 'Suggestion'),
    original: String(item.original ?? ''),
    proposed: String(item.proposed ?? ''),
    reason: String(item.reason ?? ''),
    itemIndex: typeof item.itemIndex === 'number' ? item.itemIndex : undefined,
  }));

  return {
    summary: String(parsed.summary ?? ''),
    suggestions,
    missingFacts: Array.isArray(parsed.missingFacts) ? parsed.missingFacts.map(String).filter(Boolean).slice(0, 8) : [],
    model: DEFAULT_MODEL,
    inputTokens: estimateTokens(SYSTEM_INSTRUCTION + prompt),
    outputTokens: estimateTokens(rawJson),
  };
}
