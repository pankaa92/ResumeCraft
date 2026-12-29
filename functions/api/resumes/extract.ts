interface ExtractEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface ExtractContext {
  request: Request;
  env: ExtractEnv;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

const EXTRACTION_SYSTEM = `You are a high-precision resume parser.
Rules:
1. Extract ONLY facts explicitly present in the provided resume text.
2. NEVER invent, guess, or embellish employers, dates, degrees, GPAs, locations, emails, phone numbers, skills, or metrics.
3. Leave unknown fields as empty strings "" or empty arrays [].
4. Put gaps in "missingFacts".
5. Return ONLY valid JSON matching the requested schema.`;

const SCHEMA_EXAMPLE = `{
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
    "publications": [{ "type": "Publication", "title": "", "venueOrContext": "", "year": "", "url": "" }],
    "strengths": [{ "title": "", "description": "" }],
    "books": [{ "title": "", "authorOrProvider": "", "type": "Book" }]
  },
  "missingFacts": [],
  "extractionNotes": []
}`;

export const onRequestPost = async (context: ExtractContext): Promise<Response> => {
  const apiKey = context.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY is not configured on Cloudflare Pages. Add it in Settings > Variables and Secrets, or use the offline Local Parser.' },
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

  const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 20000) : '';
  if (!rawText) {
    return jsonResponse(
      { error: 'No extracted text was supplied. Please re-upload your PDF/DOCX with AI consent checked, or paste the resume text below.' },
      400
    );
  }

  const model = (context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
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
        system_instruction: { parts: [{ text: EXTRACTION_SYSTEM }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Parse the resume text below into structured JSON matching:\n${SCHEMA_EXAMPLE}\n\nRESUME TEXT:\n${rawText}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 401 || geminiRes.status === 403) {
        return jsonResponse({ error: 'GEMINI_API_KEY could not be authorized.' }, geminiRes.status);
      }
      if (geminiRes.status === 429) {
        return jsonResponse({ error: 'AI quota reached. Try again later or use the offline Local Parser.' }, 429);
      }
      return jsonResponse({ error: `AI extraction returned HTTP ${geminiRes.status}.` }, 502);
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    let rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    if (!rawJson) {
      return jsonResponse({ error: 'AI extraction returned an empty result.' }, 502);
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    return jsonResponse({
      extractedText: rawText,
      usedOcr: false,
      model,
      content: parsed.content && typeof parsed.content === 'object' ? parsed.content : {},
      missingFacts: Array.isArray(parsed.missingFacts) ? parsed.missingFacts.map(String).filter(Boolean).slice(0, 12) : [],
      extractionNotes: Array.isArray(parsed.extractionNotes) ? parsed.extractionNotes.map(String).filter(Boolean).slice(0, 8) : [],
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse({ error: 'AI extraction timed out. Try again or continue with the offline Local Parser.' }, 504);
    }
    return jsonResponse({ error: 'AI extraction failed. Continue using the offline Local Parser below.' }, 502);
  } finally {
    clearTimeout(timer);
  }
};
