import { fetchGeminiWithFallback, readGeminiErrorMessage } from '../../_shared/gemini';

interface UploadEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface UploadContext {
  request: Request;
  env: UploadEnv;
}

const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const MAX_GEMINI_PDF_BYTES = 6 * 1024 * 1024;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._ -]/g, '_').trim().slice(0, 140) || 'resume';
}

function hasMagicBytes(bytes: Uint8Array, ext: 'pdf' | 'docx' | 'doc'): boolean {
  if (bytes.length < 4) return false;
  if (ext === 'pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (ext === 'docx') {
    return bytes[0] === 0x50 && bytes[1] === 0x4b; // PK zip header
  }
  // .doc OLE2 compound document or RTF/legacy text fallback
  return (
    (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) ||
    (bytes[0] === 0x7b && bytes[1] === 0x5c && bytes[2] === 0x72 && bytes[3] === 0x74) // {\rt
  );
}

function extractReadableStringsFromDoc(bytes: Uint8Array): string {
  // Lightweight ASCII/UTF-8 fallback text recovery for legacy .doc binaries
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const matches = raw.match(/[A-Za-z0-9@.,:;()/'"+&\- \n\r]{6,}/g) ?? [];
  const filtered = matches
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 6 && /[A-Za-z]{3,}/.test(s) && !/^(Microsoft|Normal\.dot|Root Entry|WordDocument|SummaryInformation)/i.test(s));
  return Array.from(new Set(filtered)).join('\n').slice(0, 18000);
}

const EXTRACTION_SYSTEM = `You are a high-precision resume parser.
Rules:
1. Extract ONLY facts explicitly present in the provided resume text or document.
2. NEVER invent, guess, or embellish employers, dates, degrees, GPAs, locations, emails, phone numbers, skills, or metrics.
3. Leave unknown fields as empty strings "" or empty arrays [].
4. Preserve original wording in responsibilities, achievements, and project descriptions.
5. Put any gaps (e.g., missing email, missing dates, missing summary, unreadable text) into "missingFacts".
6. Return ONLY valid JSON matching the requested shape.`;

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

async function extractWithGemini(options: {
  apiKey: string;
  model: string;
  pdfBase64?: string;
  rawText?: string;
}): Promise<{
  extractedText: string;
  content: Record<string, unknown>;
  missingFacts: string[];
  extractionNotes: string[];
}> {
  const parts: Array<Record<string, unknown>> = [];
  if (options.pdfBase64) {
    parts.push({
      inline_data: {
        mime_type: 'application/pdf',
        data: options.pdfBase64,
      },
    });
    parts.push({
      text: `Extract ONLY facts explicitly visible in this PDF resume (use OCR if scanned) into compact JSON matching:\n${SCHEMA_EXAMPLE}\nOmit empty optional arrays. Do not invent any data.`,
    });
  } else {
    parts.push({
      text: `Parse the resume text below into compact JSON matching:\n${SCHEMA_EXAMPLE}\nOmit empty optional arrays. Do not invent any data.\n\nRESUME TEXT:\n${(options.rawText ?? '').slice(0, 20000)}`,
    });
  }

  const { res } = await fetchGeminiWithFallback({
    apiKey: options.apiKey,
    preferredModel: options.model,
    timeoutMs: 45_000,
    body: {
      system_instruction: { parts: [{ text: EXTRACTION_SYSTEM }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 3500,
      },
    },
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('The GEMINI_API_KEY could not be authorized on Cloudflare Pages.');
    }
    if (res.status === 429) {
      throw new Error('Gemini API quota reached. Try again later or use the offline Local Parser.');
    }
    const detail = await readGeminiErrorMessage(res);
    throw new Error(
      detail
        ? `Gemini extraction failed (HTTP ${res.status}): ${detail}`
        : `Gemini extraction failed (HTTP ${res.status}).`
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  let rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
  if (!rawJson) {
    throw new Error('AI extraction returned an empty result.');
  }
  rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;

  return {
    extractedText:
      typeof parsed.extractedText === 'string' && parsed.extractedText.trim()
        ? parsed.extractedText.trim()
        : (options.rawText ?? ''),
    content:
      parsed.content && typeof parsed.content === 'object'
        ? (parsed.content as Record<string, unknown>)
        : {},
    missingFacts: Array.isArray(parsed.missingFacts)
      ? parsed.missingFacts.map(String).filter(Boolean).slice(0, 12)
      : [],
    extractionNotes: Array.isArray(parsed.extractionNotes)
      ? parsed.extractionNotes.map(String).filter(Boolean).slice(0, 8)
      : [],
  };
}

export const onRequestPost = async (context: UploadContext): Promise<Response> => {
  let formData: FormData;
  try {
    formData = await context.request.formData();
  } catch {
    return jsonResponse({ error: 'Invalid upload request. Please upload a PDF, DOCX, or DOC file.' }, 400);
  }

  const uploaded = formData.get('file');
  if (!uploaded || typeof uploaded === 'string') {
    return jsonResponse({ error: 'No file received. Please choose a PDF, DOCX, or DOC resume.' }, 400);
  }

  const file = uploaded as File;
  const extMatch = file.name.toLowerCase().match(/\.(pdf|docx|doc)$/);
  if (!extMatch) {
    return jsonResponse({ error: 'Unsupported file format. Please upload a PDF, DOCX, or DOC resume.' }, 400);
  }
  const ext = extMatch[1] as 'pdf' | 'docx' | 'doc';

  if (file.size === 0) {
    return jsonResponse({ error: 'The uploaded file is empty.' }, 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return jsonResponse(
      { error: `File exceeds the ${MAX_UPLOAD_MB} MB upload limit. Please compress or split the document.` },
      413
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasMagicBytes(bytes, ext)) {
    return jsonResponse(
      {
        error: `The file does not appear to be a valid .${ext} document. It may be corrupted, renamed, or encrypted.`,
      },
      400
    );
  }

  const consent = formData.get('consent') === 'true';
  const clientText = typeof formData.get('clientExtractedText') === 'string'
    ? String(formData.get('clientExtractedText')).trim()
    : '';
  const digest = await sha256Hex(bytes);
  const fileId = `cf_${crypto.randomUUID().slice(0, 12)}`;
  const warnings: string[] = [];

  const fileMeta = {
    id: fileId,
    fileName: sanitizeFileName(file.name),
    mimeType:
      file.type ||
      (ext === 'pdf'
        ? 'application/pdf'
        : ext === 'docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/msword'),
    ext,
    sizeBytes: file.size,
    sha256: digest,
    pageCount: 1,
    usedOcr: false,
    uploadedAt: new Date().toISOString(),
    guestToken: null,
  };

  const apiKey = context.env.GEMINI_API_KEY?.trim();
  const model = (context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

  // Preferred path on Cloudflare Pages: extract directly using Gemini multimodal (PDF) or extracted text (DOCX/DOC)
  if (ext === 'pdf') {
    if (clientText && clientText.length >= 40) {
      if (consent && apiKey) {
        try {
          const aiResult = await extractWithGemini({ apiKey, model, rawText: clientText });
          return jsonResponse({
            file: fileMeta,
            extractedText: aiResult.extractedText || clientText,
            needsOcr: false,
            usedOcr: false,
            structuredContent: aiResult.content,
            missingFacts: aiResult.missingFacts,
            warnings: aiResult.extractionNotes,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Gemini is temporarily busy.';
          return jsonResponse({
            file: fileMeta,
            extractedText: clientText,
            needsOcr: false,
            usedOcr: false,
            attemptedCloudOcr: true,
            structuredContent: null,
            warnings: [`${message} Extracted text is ready below — parsed instantly with the offline Local Parser.`],
          });
        }
      }
      return jsonResponse({
        file: fileMeta,
        extractedText: clientText,
        needsOcr: false,
        usedOcr: false,
        structuredContent: null,
        warnings: ['Text extracted instantly in your browser. Review fields below or enable AI consent to structure with Gemini.'],
      });
    }
    if (!consent || !apiKey) {
      warnings.push(
        !apiKey
          ? 'GEMINI_API_KEY is not configured on Cloudflare Pages yet. Add it under Settings > Variables and Secrets, or paste your resume text below for the offline Local Parser.'
          : 'Check the AI consent box above before uploading a PDF so Gemini can read both text-based and scanned PDFs on Cloudflare Pages.'
      );
      return jsonResponse({
        file: fileMeta,
        extractedText: clientText,
        needsOcr: !clientText,
        usedOcr: false,
        structuredContent: null,
        warnings,
      });
    }
    if (bytes.length > MAX_GEMINI_PDF_BYTES) {
      return jsonResponse(
        { error: 'PDF is larger than 6 MB for direct cloud extraction. Please compress the PDF or paste text into the offline Local Parser.' },
        413
      );
    }

    try {
      const pdfBase64 = uint8ToBase64(bytes);
      const aiResult = await extractWithGemini({ apiKey, model, pdfBase64 });
      return jsonResponse({
        file: { ...fileMeta, usedOcr: true },
        extractedText: aiResult.extractedText,
        needsOcr: false,
        usedOcr: true,
        structuredContent: aiResult.content,
        missingFacts: aiResult.missingFacts,
        warnings: aiResult.extractionNotes,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF extraction failed.';
      return jsonResponse(
        {
          file: fileMeta,
          extractedText: clientText,
          needsOcr: true,
          usedOcr: false,
          attemptedCloudOcr: true,
          structuredContent: null,
          warnings: [`${message} You can retry or paste the text below to use the offline Local Parser.`],
        },
        200
      );
    }
  }

  // DOCX / DOC path: prefer browser-extracted DOCX text, fallback to lightweight .doc string recovery
  const recoveredText = clientText || (ext === 'doc' ? extractReadableStringsFromDoc(bytes) : '');
  if (recoveredText && consent && apiKey) {
    try {
      const aiResult = await extractWithGemini({ apiKey, model, rawText: recoveredText });
      return jsonResponse({
        file: fileMeta,
        extractedText: aiResult.extractedText || recoveredText,
        needsOcr: false,
        usedOcr: false,
        structuredContent: aiResult.content,
        missingFacts: aiResult.missingFacts,
        warnings: aiResult.extractionNotes,
      });
    } catch (err) {
      warnings.push(
        err instanceof Error ? err.message : 'AI structuring failed; falling back to extracted text.'
      );
    }
  }

  if (!recoveredText) {
    warnings.push(
      'Could not extract plain text from this file automatically. Save it as a PDF or DOCX, or paste the resume text below for the offline Local Parser.'
    );
  } else if (ext === 'doc' && !clientText) {
    warnings.push('Legacy .DOC text recovery is approximate. Please review every field carefully or re-save as .PDF / .DOCX for best results.');
  }

  return jsonResponse({
    file: fileMeta,
    extractedText: recoveredText,
    needsOcr: false,
    usedOcr: false,
    structuredContent: null,
    warnings,
  });
};
