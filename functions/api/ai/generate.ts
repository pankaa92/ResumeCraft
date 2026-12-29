interface AIEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface AIContext {
  request: Request;
  env: AIEnv;
}

const ALLOWED_TASKS = new Set([
  'summary',
  'enhance_experience',
  'project_description',
  'skills',
  'grammar',
  'jd_analysis',
  'keyword_match',
  'ats_recommendations',
  'review',
  'cover_letter',
  'interview_questions',
]);

const SYSTEM_INSTRUCTION = `You are ResumeCraft AI's careful, fact-grounded career writing assistant.
Strict rules:
1. Only write content relevant to the requested resume section or task.
2. Strictly preserve the user's real information. NEVER invent qualifications, degrees, companies, job titles, dates, metrics, certifications, or skills.
3. Whenever helpful facts are missing, ask for them in the "missingFacts" array rather than fabricating them.
4. Use crisp, professional, concrete language free of cliches and buzzwords.
5. Do not guarantee ATS acceptance, job offers, or interviews.
6. Always output valid JSON matching the schema: {"content": string, "suggestions": string[], "missingFacts": string[]}.`;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function buildPrompt(payload: {
  task: string;
  inputText?: string;
  jobDescription?: string;
  targetRole?: string;
  company?: string;
  tone?: string;
  resumeExcerpt?: Record<string, unknown>;
}): string {
  const excerptJson = payload.resumeExcerpt ? JSON.stringify(payload.resumeExcerpt).slice(0, 5000) : '{}';
  const input = (payload.inputText ?? '').trim().slice(0, 4000);
  const jd = (payload.jobDescription ?? '').trim().slice(0, 4000);
  const role = (payload.targetRole ?? '').trim().slice(0, 120);
  const company = (payload.company ?? '').trim().slice(0, 120);
  const tone = (payload.tone ?? 'professional').trim().slice(0, 40);

  switch (payload.task) {
    case 'summary':
      return `Task: Write a concise 2-4 sentence professional resume summary tailored for "${role || 'the user target role'}". Only use verified facts from this excerpt: ${excerptJson}. Notes: ${input}. Return JSON with content, suggestions (2 options), missingFacts.`;
    case 'enhance_experience':
      return `Task: Tighten and improve this work experience description/bullets without inventing any numbers, employers, tools, or outcomes. Target role: ${role || 'General'}. Original: ${input}. Return JSON with content, suggestions (up to 3 bullet alternatives), missingFacts.`;
    case 'project_description':
      return `Task: Write a crisp resume project description using ONLY the facts provided. Project details: ${input}. Excerpt: ${excerptJson}. Return JSON with content (2 sentences), suggestions (2-3 bullets), missingFacts.`;
    case 'skills':
      return `Task: Suggest relevant skills to verify and consider adding based on this resume excerpt and job description. Context: ${excerptJson}. Role: ${role}. JD: ${jd}. Return JSON with content (short advisory note), suggestions (6-12 skills), missingFacts.`;
    case 'grammar':
      return `Task: Proofread and correct grammar, spelling, punctuation, and passive phrasing while preserving exact factual meaning. Text: ${input}. Return JSON with content (corrected text), suggestions (specific edits), missingFacts.`;
    case 'jd_analysis':
      return `Task: Analyze this job description and extract core requirements and key terminology. JD: ${jd}. Return JSON with content, suggestions (8-12 keywords), missingFacts.`;
    case 'keyword_match':
      return `Task: Compare the resume excerpt against the job description and identify matched terms and genuine gaps. Excerpt: ${excerptJson}. JD: ${jd}. Return JSON with content, suggestions (honest missing keywords), missingFacts.`;
    case 'ats_recommendations':
      return `Task: Provide realistic, advisory ATS formatting and phrasing recommendations (never guarantee passage). Excerpt: ${excerptJson}. JD: ${jd}. Return JSON with content, suggestions (4-6 actions), missingFacts.`;
    case 'review':
      return `Task: Perform a constructive senior recruiter review of this resume excerpt. Excerpt: ${excerptJson}. Return JSON with content (3-sentence critique), suggestions (4-6 concrete improvements), missingFacts.`;
    case 'cover_letter':
      return `Task: Draft a grounded cover letter (${tone} tone) for "${role || 'Target Role'}" at "${company || 'the company'}". Never invent credentials or metrics. Use [placeholders] if missing. Excerpt: ${excerptJson}. JD: ${jd}. Notes: ${input}. Return JSON with content, suggestions (2 opening hooks), missingFacts.`;
    case 'interview_questions':
      return `Task: Generate role-specific interview prep questions grounded in this resume and JD. Excerpt: ${excerptJson}. JD: ${jd}. Role: ${role}. Return JSON with content, suggestions (6-8 questions), missingFacts.`;
    default:
      return `Task: Review this resume context: ${excerptJson}`;
  }
}

export const onRequestPost = async (context: AIContext): Promise<Response> => {
  const apiKey = context.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error: 'AI provider key is not configured on Cloudflare Pages. Add GEMINI_API_KEY under Settings > Variables and Secrets, or use Local Mode.',
      },
      503
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return jsonResponse({ error: 'Request payload must be a JSON object.' }, 400);
  }

  const body = rawBody as Record<string, unknown>;
  const task = typeof body.task === 'string' ? body.task : '';
  if (!ALLOWED_TASKS.has(task)) {
    return jsonResponse({ error: 'Unsupported AI task.' }, 400);
  }
  if (body.consent !== true) {
    return jsonResponse(
      { error: 'Explicit consent is required before sending resume content to the AI service.' },
      400
    );
  }

  const model = (context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const prompt = buildPrompt({
    task,
    inputText: typeof body.inputText === 'string' ? body.inputText.slice(0, 6000) : undefined,
    jobDescription: typeof body.jobDescription === 'string' ? body.jobDescription.slice(0, 8000) : undefined,
    targetRole: typeof body.targetRole === 'string' ? body.targetRole.slice(0, 160) : undefined,
    company: typeof body.company === 'string' ? body.company.slice(0, 160) : undefined,
    tone: typeof body.tone === 'string' ? body.tone.slice(0, 40) : undefined,
    resumeExcerpt:
      body.resumeExcerpt && typeof body.resumeExcerpt === 'object'
        ? (body.resumeExcerpt as Record<string, unknown>)
        : undefined,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              content: { type: 'STRING' },
              suggestions: { type: 'ARRAY', items: { type: 'STRING' } },
              missingFacts: { type: 'ARRAY', items: { type: 'STRING' } },
            },
            required: ['content', 'suggestions', 'missingFacts'],
          },
        },
      }),
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 401 || geminiRes.status === 403) {
        return jsonResponse({ error: 'The AI provider key could not be authorized. Check GEMINI_API_KEY in Cloudflare Pages.' }, geminiRes.status);
      }
      if (geminiRes.status === 429) {
        return jsonResponse({ error: 'AI provider quota limit reached. Try again later or use Local Mode.' }, 429);
      }
      return jsonResponse({ error: `AI provider returned HTTP ${geminiRes.status}.` }, 502);
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!rawText) {
      return jsonResponse({ error: 'The AI provider returned an empty response.' }, 502);
    }

    let parsed: { content?: unknown; suggestions?: unknown; missingFacts?: unknown };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { content: rawText, suggestions: [], missingFacts: [] };
    }

    return jsonResponse({
      task,
      source: 'gemini',
      model,
      cached: false,
      content: typeof parsed.content === 'string' ? parsed.content.trim() : '',
      suggestions: Array.isArray(parsed.suggestions)
        ? parsed.suggestions.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
        : [],
      missingFacts: Array.isArray(parsed.missingFacts)
        ? parsed.missingFacts.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [],
      inputTokens: data.usageMetadata?.promptTokenCount ?? estimateTokens(SYSTEM_INSTRUCTION + prompt),
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? estimateTokens(rawText),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse({ error: 'AI request timed out. Try again or switch to Local Mode.' }, 504);
    }
    return jsonResponse({ error: 'AI request failed. Please try again or use Local Mode.' }, 502);
  } finally {
    clearTimeout(timer);
  }
};
