interface EnhanceEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface EnhanceContext {
  request: Request;
  env: EnhanceEnv;
}

const ACTION_DIRECTIVES: Record<string, string> = {
  improve_summary: 'Generate 1–2 crisp, stronger options for the "summary" section only using facts present in the resume.',
  rewrite_experience: 'Rewrite each work experience description/achievements in "experience" (provide itemIndex 0, 1, ... matching array order). Never invent metrics or employers.',
  improve_projects: 'Improve each project description in "projects" (provide itemIndex 0, 1, ... matching array order). Keep technologies and facts accurate.',
  correct_grammar: 'Identify grammar, spelling, punctuation, or passive phrasing issues in summary/experience/projects and provide clean corrected replacements.',
  suggest_skills: 'Suggest relevant verified-to-confirm skills for "skills" based on the resume and target job description. Return comma-separated skill names in "proposed".',
  identify_missing: 'Identify missing sections, dates, metrics, or contact details the candidate should consider supplying (never fabricate them).',
  optimize_jd: 'Compare the resume carefully against the supplied job description and propose targeted, honest rewrites (summary, experience bullets, or genuine skill terms) to align phrasing.',
  ats_recommendations: 'Provide prioritized, advisory ATS formatting and keyword clarity recommendations without guaranteeing ATS passage.',
};

const SYSTEM_INSTRUCTION = `You are ResumeCraft AI's careful, fact-grounded career writing assistant.
Strict rules:
1. Only write content relevant to the requested resume section or task.
2. Strictly preserve the user's real information. NEVER invent qualifications, degrees, companies, job titles, dates, metrics, certifications, or skills.
3. Return valid JSON matching: {"summary": string, "suggestions": [{"section": "summary"|"experience"|"projects"|"skills"|"missing"|"ats"|"grammar", "label": string, "original": string, "proposed": string, "reason": string, "itemIndex"?: number}], "missingFacts": string[]}.`;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export const onRequestPost = async (context: EnhanceContext): Promise<Response> => {
  const apiKey = context.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY is not configured on Cloudflare Pages. Switch to Local Mode or add GEMINI_API_KEY in Cloudflare Dashboard.' },
      503
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (body.consent !== true) {
    return jsonResponse({ error: 'Explicit consent is required before sending resume content to the AI service.' }, 400);
  }

  const action = typeof body.action === 'string' ? body.action : '';
  const directive = ACTION_DIRECTIVES[action];
  if (!directive) {
    return jsonResponse({ error: 'Unsupported enhancement action.' }, 400);
  }

  const contentJson = JSON.stringify(body.content ?? {}).slice(0, 12000);
  const jd = typeof body.jobDescription === 'string' ? body.jobDescription.trim().slice(0, 5000) : '';
  const role = typeof body.targetRole === 'string' ? body.targetRole.trim().slice(0, 120) : '';
  const model = (context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

  const prompt = `Action: ${action}
Directive: ${directive}
Target role: ${role || 'Not specified'}
Job description: ${jd || 'None supplied'}

RESUME JSON:
${contentJson}

Return granular reviewable items in "suggestions". Keep "reason" brief and factual.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);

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
          temperature: 0.25,
        },
      }),
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 401 || geminiRes.status === 403) {
        return jsonResponse({ error: 'GEMINI_API_KEY could not be authorized.' }, geminiRes.status);
      }
      if (geminiRes.status === 429) {
        return jsonResponse({ error: 'AI quota reached. Switch to Local Mode or try again later.' }, 429);
      }
      return jsonResponse({ error: `AI enhancement returned HTTP ${geminiRes.status}.` }, 502);
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    let rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    if (!rawJson) {
      return jsonResponse({ error: 'AI enhancement returned an empty result.' }, 502);
    }

    const parsed = JSON.parse(rawJson) as {
      summary?: string;
      suggestions?: Array<Record<string, unknown>>;
      missingFacts?: unknown[];
    };

    const allowedSections = new Set(['summary', 'experience', 'projects', 'skills', 'missing', 'ats', 'grammar']);
    const suggestions = (parsed.suggestions ?? []).slice(0, 12).map((item, idx) => ({
      id: `sug_${action}_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      section: allowedSections.has(String(item.section)) ? String(item.section) : 'ats',
      label: String(item.label ?? 'Suggestion'),
      original: String(item.original ?? ''),
      proposed: String(item.proposed ?? ''),
      reason: String(item.reason ?? ''),
      itemIndex: typeof item.itemIndex === 'number' ? item.itemIndex : undefined,
    }));

    return jsonResponse({
      summary: String(parsed.summary ?? ''),
      suggestions,
      missingFacts: Array.isArray(parsed.missingFacts) ? parsed.missingFacts.map(String).filter(Boolean).slice(0, 8) : [],
      model,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse({ error: 'AI enhancement timed out. Try again or switch to Local Mode.' }, 504);
    }
    return jsonResponse({ error: 'AI enhancement failed. Switch to Local Mode for offline checks.' }, 502);
  } finally {
    clearTimeout(timer);
  }
};
