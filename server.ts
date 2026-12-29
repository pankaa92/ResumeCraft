import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import {
  extractResumeWithAI,
  runGranularEnhancement,
  runHybridAI,
  type EnhancementAction,
  type ServerAITask,
} from './server/ai.ts';
import {
  deleteStoredUpload,
  DocumentValidationError,
  getMaxUploadBytes,
  getMaxUploadMb,
  parseResumeBuffer,
  resolveStoredUploadPath,
  sanitizeDisplayFilename,
  saveOriginalUpload,
} from './server/parser.ts';
import {
  createSession,
  defaultUserSettings,
  hashPassword,
  loadDb,
  revokeSession,
  revokeUserSessions,
  saveDb,
  toPublicProfile,
  verifyPassword,
  verifySession,
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '4mb' }));

// Minimal in-memory IP rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  const userId = verifySession(token);
  if (!userId) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.userId = userId;
  next();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  const userId = verifySession(token);
  if (userId) {
    req.userId = userId;
  }
  next();
}

// Validation schemas
const registerSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(8).max(128),
  fullName: z.string().min(1).max(120),
});

const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(1).max(128),
});

const recoverSchema = z.object({
  email: z.string().email().max(180),
});

const aiRequestSchema = z.object({
  task: z.enum([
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
  ]),
  consent: z.literal(true, {
    error: 'Explicit consent is required before sending resume content to the AI service.',
  }),
  inputText: z.string().max(6000).optional(),
  jobDescription: z.string().max(8000).optional(),
  targetRole: z.string().max(160).optional(),
  company: z.string().max(160).optional(),
  tone: z.string().max(40).optional(),
  resumeExcerpt: z.record(z.string(), z.unknown()).optional(),
});

const resumePayloadSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(160),
  content: z.record(z.string(), z.unknown()),
  design: z.record(z.string(), z.unknown()),
  sectionOrder: z.array(z.string()).max(20),
  hiddenSections: z.array(z.string()).max(20),
  version: z.number().int().min(1).optional(),
  versions: z.array(z.record(z.string(), z.unknown())).max(30).optional(),
  originalFile: z.record(z.string(), z.unknown()).nullable().optional(),
  completionScore: z.number().min(0).max(100).optional(),
});

const coverLetterSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  resumeId: z.string().nullable().optional(),
  title: z.string().min(1).max(160),
  company: z.string().max(160).default(''),
  roleTitle: z.string().max(160).default(''),
  recipientName: z.string().max(160).default(''),
  jobDescription: z.string().max(8000).default(''),
  body: z.string().max(12000).default(''),
  tone: z.enum(['professional', 'confident', 'concise', 'warm']).default('professional'),
});

const jobAnalysisSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  resumeId: z.string().nullable().optional(),
  jobTitle: z.string().max(160).default(''),
  company: z.string().max(160).default(''),
  jobDescription: z.string().min(10).max(12000),
  advisoryScore: z.number().min(0).max(100),
  result: z.record(z.string(), z.unknown()),
});

const settingsSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  defaultPageSize: z.enum(['A4', 'LETTER']).optional(),
  defaultTemplateId: z.string().max(60).optional(),
  aiMode: z.enum(['local', 'hybrid']).optional(),
  aiConsentRemembered: z.boolean().optional(),
  dailyTokenLimit: z.number().int().min(1000).max(500000).optional(),
  autosaveEnabled: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// Health & AI Availability
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
  });
});

// ---------------------------------------------------------------------------
// Authentication Endpoints (scrypt + server-verified Bearer token)
// ---------------------------------------------------------------------------
app.post('/api/auth/register', (req, res) => {
  const clientKey = `auth:${req.ip ?? 'local'}`;
  if (!checkRateLimit(clientKey, 20, 60_000)) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' });
    return;
  }

  const db = loadDb();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  if (db.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(parsed.data.password);
  const profile = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    fullName: parsed.data.fullName.trim(),
    avatarUrl: null,
    plan: 'free' as const,
    aiConsentGranted: false,
    aiConsentAt: null,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    updatedAt: now,
  };

  db.profiles.push(profile);
  db.userSettings.push(defaultUserSettings(profile.id));
  saveDb(db);

  const token = createSession(profile.id);
  res.status(201).json({ token, user: toPublicProfile(profile) });
});

app.post('/api/auth/login', (req, res) => {
  const clientKey = `auth:${req.ip ?? 'local'}`;
  if (!checkRateLimit(clientKey, 25, 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }

  const db = loadDb();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const profile = db.profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
  if (!profile || !verifyPassword(parsed.data.password, profile.passwordSalt, profile.passwordHash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  const token = createSession(profile.id);
  res.json({ token, user: toPublicProfile(profile) });
});

app.post('/api/auth/logout', (req, res) => {
  revokeSession(getBearerToken(req));
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const profile = db.profiles.find((p) => p.id === req.userId);
  if (!profile) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const settings = db.userSettings.find((s) => s.userId === req.userId) ?? defaultUserSettings(profile.id);
  res.json({ user: toPublicProfile(profile), settings });
});

app.post('/api/auth/recover', (req, res) => {
  const parsed = recoverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  // Never leak whether an account exists
  res.json({
    ok: true,
    message: 'If an account matches that email, recovery instructions are queued. For local-only deployments, configure an email provider in Supabase Auth.',
  });
});

// ---------------------------------------------------------------------------
// Hybrid AI Endpoint (Explicit consent + Rate limit + Cache + Token tracking)
// ---------------------------------------------------------------------------
app.post('/api/ai/generate', optionalAuth, async (req: AuthedRequest, res) => {
  const clientKey = `ai:${req.userId ?? req.ip ?? 'guest'}`;
  const limitPerMin = Number(process.env.AI_RATE_LIMIT_PER_MINUTE) || 20;
  if (!checkRateLimit(clientKey, limitPerMin, 60_000)) {
    res.status(429).json({
      error: 'AI request limit reached for this minute. Wait briefly or switch to Local Mode.',
    });
    return;
  }

  const parsed = aiRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid AI request payload.',
    });
    return;
  }

  const db = loadDb();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const dailyLimit =
    (req.userId
      ? db.userSettings.find((s) => s.userId === req.userId)?.dailyTokenLimit
      : undefined) ?? (Number(process.env.AI_MAX_DAILY_TOKENS) || 100000);

  const usedToday = db.aiUsage
    .filter((u) => {
      const sameOwner = req.userId ? u.userId === req.userId : u.userId === null;
      return sameOwner && !u.cached && new Date(u.createdAt).getTime() >= todayStart.getTime();
    })
    .reduce((acc, u) => acc + u.inputTokens + u.outputTokens, 0);

  if (usedToday >= dailyLimit) {
    res.status(429).json({
      error: 'Daily AI token budget reached. You can raise the limit in Settings or keep working with Local Mode.',
    });
    return;
  }

  try {
    const result = await runHybridAI({
      task: parsed.data.task as ServerAITask,
      inputText: parsed.data.inputText,
      jobDescription: parsed.data.jobDescription,
      targetRole: parsed.data.targetRole,
      company: parsed.data.company,
      tone: parsed.data.tone,
      resumeExcerpt: parsed.data.resumeExcerpt,
    });

    const usageEntry = {
      id: crypto.randomUUID(),
      userId: req.userId ?? null,
      task: result.task,
      provider: 'gemini',
      model: result.model,
      inputTokens: result.cached ? 0 : result.inputTokens,
      outputTokens: result.cached ? 0 : result.outputTokens,
      cached: result.cached,
      createdAt: new Date().toISOString(),
    };
    db.aiUsage.push(usageEntry);
    if (db.aiUsage.length > 2000) {
      db.aiUsage = db.aiUsage.slice(-2000);
    }
    saveDb(db);

    res.json(result);
  } catch (err: unknown) {
    const errorObj = err as { statusCode?: number; status?: number; message?: string };
    const status = errorObj.statusCode || errorObj.status || 502;
    const message = errorObj.message || 'AI provider request failed.';

    if (status === 401 || status === 403) {
      res.status(status).json({
        error: 'The AI provider key could not be authorized. Check Settings > Secrets or use Local Mode.',
      });
      return;
    }
    if (status === 429) {
      res.status(429).json({
        error: 'AI provider quota limit reached. Try again later or use Local Mode.',
      });
      return;
    }
    res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
  }
});

// ---------------------------------------------------------------------------
// Resume Upload, Real Document Parsing, OCR, Extraction & Enhancement
// ---------------------------------------------------------------------------
const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getMaxUploadBytes(),
    files: 1,
  },
});

function sha256Hex(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

app.get('/api/uploads/config', (_req, res) => {
  res.json({
    maxUploadMb: getMaxUploadMb(),
    maxUploadBytes: getMaxUploadBytes(),
    acceptedExtensions: ['.pdf', '.docx', '.doc'],
  });
});

app.post('/api/resumes/upload', optionalAuth, (req: AuthedRequest, res) => {
  const clientKey = `upload:${req.userId ?? req.ip ?? 'guest'}`;
  if (!checkRateLimit(clientKey, 15, 60_000)) {
    res.status(429).json({ error: 'Upload rate limit reached. Please wait a minute and try again.' });
    return;
  }

  uploadMiddleware.single('file')(req, res, async (multerErr: unknown) => {
    if (multerErr) {
      const mErr = multerErr as { code?: string; message?: string };
      if (mErr.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: `File exceeds the ${getMaxUploadMb()} MB upload limit. Please compress or split the document and try again.`,
        });
        return;
      }
      res.status(400).json({ error: mErr.message || 'Unable to receive uploaded file.' });
      return;
    }

    const uploaded = req.file;
    if (!uploaded || !uploaded.buffer || uploaded.buffer.length === 0) {
      res.status(400).json({ error: 'Please select a PDF, DOCX, or DOC resume file to upload.' });
      return;
    }

    const safeDisplayName = sanitizeDisplayFilename(uploaded.originalname);

    try {
      const parsed = await parseResumeBuffer(uploaded.buffer, safeDisplayName);
      const { storedName, sha256 } = saveOriginalUpload(uploaded.buffer, parsed.ext);
      const fileId = crypto.randomUUID();
      const guestToken = req.userId ? null : crypto.randomBytes(24).toString('base64url');
      const uploadedAt = new Date().toISOString();

      const usedOcr = false;
      const extractedText = parsed.extractedText;
      const structuredContent: Record<string, unknown> | null = null;
      const missingFacts: string[] = [];
      const extractionNotes: string[] = [...parsed.warnings];
      const extractionSource: 'parser' | 'gemini-ocr' | 'gemini' = 'parser';

      // OCR and AI extraction run as a separate fast follow-up request (/api/resumes/extract)
      // so the original uploaded file is always preserved and returned immediately.

      const db = loadDb();
      db.uploadedFiles.push({
        id: fileId,
        userId: req.userId ?? null,
        guestTokenHash: guestToken ? sha256Hex(guestToken) : null,
        originalName: safeDisplayName,
        storedName,
        mimeType: parsed.mimeType,
        ext: parsed.ext,
        sizeBytes: uploaded.buffer.length,
        sha256,
        pageCount: parsed.pageCount,
        usedOcr,
        uploadedAt,
      });
      saveDb(db);

      res.status(201).json({
        file: {
          id: fileId,
          fileName: safeDisplayName,
          mimeType: parsed.mimeType,
          ext: parsed.ext,
          sizeBytes: uploaded.buffer.length,
          sha256,
          pageCount: parsed.pageCount,
          usedOcr,
          uploadedAt,
          guestToken,
        },
        extractedText,
        needsOcr: parsed.needsOcr && !usedOcr,
        isLikelyScanned: parsed.isLikelyScanned,
        usedOcr,
        extractionSource,
        structuredContent,
        missingFacts,
        warnings: extractionNotes,
      });
    } catch (err: unknown) {
      if (err instanceof DocumentValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unexpected error while processing document.',
      });
    }
  });
});

const extractSchema = z.object({
  fileId: z.string().min(1).max(120).optional(),
  guestToken: z.string().max(120).optional(),
  rawText: z.string().max(25000).optional(),
  useOcr: z.boolean().default(false),
  consent: z.literal(true, {
    error: 'Explicit consent is required before sending resume content to AI extraction.',
  }),
});

app.post('/api/resumes/extract', optionalAuth, async (req: AuthedRequest, res) => {
  const clientKey = `extract:${req.userId ?? req.ip ?? 'guest'}`;
  if (!checkRateLimit(clientKey, 15, 60_000)) {
    res.status(429).json({ error: 'Too many extraction requests. Please wait a minute.' });
    return;
  }

  const parsed = extractSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid extraction request.' });
    return;
  }

  try {
    let pdfBuffer: Buffer | undefined;
    if (parsed.data.useOcr && parsed.data.fileId) {
      const db = loadDb();
      const fileRecord = db.uploadedFiles.find((f) => f.id === parsed.data.fileId);
      if (!fileRecord) {
        res.status(404).json({ error: 'Uploaded source file not found.' });
        return;
      }
      const allowed = fileRecord.userId
        ? fileRecord.userId === req.userId
        : Boolean(fileRecord.guestTokenHash && parsed.data.guestToken && sha256Hex(parsed.data.guestToken) === fileRecord.guestTokenHash);
      if (!allowed) {
        res.status(403).json({ error: 'You do not have access to this uploaded file.' });
        return;
      }
      const filePath = resolveStoredUploadPath(fileRecord.storedName);
      if (filePath && fileRecord.ext === 'pdf') {
        pdfBuffer = fs.readFileSync(filePath);
      }
    }

    const result = await extractResumeWithAI({
      rawText: parsed.data.rawText,
      pdfBuffer,
      useOcr: Boolean(parsed.data.useOcr && pdfBuffer),
    });

    const db = loadDb();
    db.aiUsage.push({
      id: crypto.randomUUID(),
      userId: req.userId ?? null,
      task: result.usedOcr ? 'resume_ocr_extract' : 'resume_extract',
      provider: 'gemini',
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cached: false,
      createdAt: new Date().toISOString(),
    });
    if (parsed.data.fileId && result.usedOcr) {
      const fIdx = db.uploadedFiles.findIndex((f) => f.id === parsed.data.fileId);
      if (fIdx >= 0) db.uploadedFiles[fIdx].usedOcr = true;
    }
    saveDb(db);

    res.json({
      source: result.usedOcr ? 'gemini-ocr' : 'gemini',
      extractedText: result.extractedText,
      usedOcr: result.usedOcr,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      content: result.content,
      missingFacts: result.missingFacts,
      extractionNotes: result.extractionNotes,
    });
  } catch (err: unknown) {
    const errorObj = err as { statusCode?: number; status?: number; message?: string };
    const status = errorObj.statusCode || errorObj.status || 502;
    res.status(status >= 400 && status < 600 ? status : 502).json({
      error: errorObj.message || 'Structured extraction failed. You can use the local parser instead.',
    });
  }
});

const enhanceSchema = z.object({
  action: z.enum([
    'improve_summary',
    'rewrite_experience',
    'improve_projects',
    'correct_grammar',
    'suggest_skills',
    'identify_missing',
    'optimize_jd',
    'ats_recommendations',
  ]),
  content: z.record(z.string(), z.unknown()),
  jobDescription: z.string().max(8000).optional(),
  targetRole: z.string().max(160).optional(),
  consent: z.literal(true, {
    error: 'Explicit consent is required before sending resume content to the AI service.',
  }),
});

app.post('/api/resumes/enhance', optionalAuth, async (req: AuthedRequest, res) => {
  const clientKey = `enhance:${req.userId ?? req.ip ?? 'guest'}`;
  if (!checkRateLimit(clientKey, 20, 60_000)) {
    res.status(429).json({ error: 'Rate limit reached. Please wait a moment or run local enhancements.' });
    return;
  }

  const parsed = enhanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid enhancement payload.' });
    return;
  }

  try {
    const result = await runGranularEnhancement({
      action: parsed.data.action as EnhancementAction,
      content: parsed.data.content,
      jobDescription: parsed.data.jobDescription,
      targetRole: parsed.data.targetRole,
    });

    const db = loadDb();
    db.aiUsage.push({
      id: crypto.randomUUID(),
      userId: req.userId ?? null,
      task: `enhance_${parsed.data.action}`,
      provider: 'gemini',
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cached: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);

    res.json({
      source: 'gemini',
      ...result,
    });
  } catch (err: unknown) {
    const errorObj = err as { statusCode?: number; status?: number; message?: string };
    const status = errorObj.statusCode || errorObj.status || 502;
    res.status(status >= 400 && status < 600 ? status : 502).json({
      error: errorObj.message || 'Enhancement request failed. Try Local Mode.',
    });
  }
});

app.get('/api/uploads/:id/download', optionalAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const record = db.uploadedFiles.find((f) => f.id === req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Original uploaded file not found.' });
    return;
  }

  const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
  const headerToken = typeof req.headers['x-guest-file-token'] === 'string' ? req.headers['x-guest-file-token'] : '';
  const providedToken = headerToken || queryToken;

  const isAllowed = record.userId
    ? record.userId === req.userId
    : Boolean(record.guestTokenHash && providedToken && sha256Hex(providedToken) === record.guestTokenHash);

  if (!isAllowed) {
    res.status(403).json({ error: 'Not authorized to download this uploaded file.' });
    return;
  }

  const resolvedPath = resolveStoredUploadPath(record.storedName);
  if (!resolvedPath) {
    res.status(404).json({ error: 'Stored file is no longer available on disk.' });
    return;
  }

  res.setHeader('Content-Type', record.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${sanitizeDisplayFilename(record.originalName)}"`
  );
  fs.createReadStream(resolvedPath).pipe(res);
});

// ---------------------------------------------------------------------------
// Cloud Resumes CRUD & Safe Guest Migration (strict userId isolation)
// ---------------------------------------------------------------------------
app.get('/api/resumes', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const resumes = db.resumes
    .filter((r) => r.userId === req.userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  res.json({ resumes });
});

app.post('/api/resumes', requireAuth, (req: AuthedRequest, res) => {
  const parsed = resumePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid resume payload.' });
    return;
  }

  const db = loadDb();
  const now = new Date().toISOString();
  const newResume = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    title: parsed.data.title,
    content: parsed.data.content,
    design: parsed.data.design,
    sectionOrder: parsed.data.sectionOrder,
    hiddenSections: parsed.data.hiddenSections,
    version: parsed.data.version ?? 1,
    versions: parsed.data.versions ?? [],
    originalFile: parsed.data.originalFile ?? null,
    completionScore: parsed.data.completionScore ?? 0,
    createdAt: now,
    updatedAt: now,
  };
  db.resumes.push(newResume);
  saveDb(db);
  res.status(201).json({ resume: newResume });
});

app.put('/api/resumes/:id', requireAuth, (req: AuthedRequest, res) => {
  const parsed = resumePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid resume payload.' });
    return;
  }

  const db = loadDb();
  const idx = db.resumes.findIndex((r) => r.id === req.params.id && r.userId === req.userId);
  if (idx === -1) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const existing = db.resumes[idx];
  const updated = {
    ...existing,
    title: parsed.data.title,
    content: parsed.data.content,
    design: parsed.data.design,
    sectionOrder: parsed.data.sectionOrder,
    hiddenSections: parsed.data.hiddenSections,
    version: parsed.data.version ?? existing.version + 1,
    versions: parsed.data.versions ?? existing.versions,
    originalFile: parsed.data.originalFile !== undefined ? parsed.data.originalFile : existing.originalFile ?? null,
    completionScore: parsed.data.completionScore ?? existing.completionScore,
    updatedAt: new Date().toISOString(),
  };
  db.resumes[idx] = updated;
  saveDb(db);
  res.json({ resume: updated });
});

app.delete('/api/resumes/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const before = db.resumes.length;
  db.resumes = db.resumes.filter((r) => !(r.id === req.params.id && r.userId === req.userId));
  if (db.resumes.length === before) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  saveDb(db);
  res.json({ ok: true });
});

// Safe guest-to-account migration (NEVER overwrites existing cloud resumes)
app.post('/api/sync/migrate', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    resumes: z.array(resumePayloadSchema).max(50).default([]),
    coverLetters: z.array(coverLetterSchema).max(50).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid migration payload.' });
    return;
  }

  const db = loadDb();
  const existingTitlesAndIds = new Set(
    db.resumes.filter((r) => r.userId === req.userId).map((r) => r.id)
  );
  const now = new Date().toISOString();
  let migratedResumes = 0;

  for (const r of parsed.data.resumes) {
    const newId = r.id && !existingTitlesAndIds.has(r.id) ? r.id : crypto.randomUUID();
    // Skip if exact same resume id already belongs to this user
    if (r.id && existingTitlesAndIds.has(r.id)) {
      continue;
    }
    db.resumes.push({
      id: newId,
      userId: req.userId!,
      title: r.title,
      content: r.content,
      design: r.design,
      sectionOrder: r.sectionOrder,
      hiddenSections: r.hiddenSections,
      version: r.version ?? 1,
      versions: r.versions ?? [],
      originalFile: r.originalFile ?? null,
      completionScore: r.completionScore ?? 0,
      createdAt: now,
      updatedAt: now,
    });
    migratedResumes += 1;
  }

  const existingLetterIds = new Set(
    db.coverLetters.filter((c) => c.userId === req.userId).map((c) => c.id)
  );
  let migratedLetters = 0;
  for (const c of parsed.data.coverLetters) {
    if (c.id && existingLetterIds.has(c.id)) {
      continue;
    }
    db.coverLetters.push({
      id: c.id ?? crypto.randomUUID(),
      userId: req.userId!,
      resumeId: c.resumeId ?? null,
      title: c.title,
      company: c.company,
      roleTitle: c.roleTitle,
      recipientName: c.recipientName,
      jobDescription: c.jobDescription,
      body: c.body,
      tone: c.tone,
      createdAt: now,
      updatedAt: now,
    });
    migratedLetters += 1;
  }

  saveDb(db);
  res.json({ ok: true, migratedResumes, migratedLetters });
});

// ---------------------------------------------------------------------------
// Cover Letters CRUD
// ---------------------------------------------------------------------------
app.get('/api/cover-letters', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const coverLetters = db.coverLetters
    .filter((c) => c.userId === req.userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  res.json({ coverLetters });
});

app.post('/api/cover-letters', requireAuth, (req: AuthedRequest, res) => {
  const parsed = coverLetterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid cover letter payload.' });
    return;
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    resumeId: parsed.data.resumeId ?? null,
    title: parsed.data.title,
    company: parsed.data.company,
    roleTitle: parsed.data.roleTitle,
    recipientName: parsed.data.recipientName,
    jobDescription: parsed.data.jobDescription,
    body: parsed.data.body,
    tone: parsed.data.tone,
    createdAt: now,
    updatedAt: now,
  };
  db.coverLetters.push(record);
  saveDb(db);
  res.status(201).json({ coverLetter: record });
});

app.delete('/api/cover-letters/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  db.coverLetters = db.coverLetters.filter((c) => !(c.id === req.params.id && c.userId === req.userId));
  saveDb(db);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Job Analyses & AI Usage History
// ---------------------------------------------------------------------------
app.get('/api/job-analyses', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const analyses = db.jobAnalyses
    .filter((a) => a.userId === req.userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ analyses });
});

app.post('/api/job-analyses', requireAuth, (req: AuthedRequest, res) => {
  const parsed = jobAnalysisSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid job analysis payload.' });
    return;
  }
  const db = loadDb();
  const record = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    resumeId: parsed.data.resumeId ?? null,
    jobTitle: parsed.data.jobTitle,
    company: parsed.data.company,
    jobDescription: parsed.data.jobDescription,
    advisoryScore: parsed.data.advisoryScore,
    result: parsed.data.result,
    createdAt: new Date().toISOString(),
  };
  db.jobAnalyses.push(record);
  saveDb(db);
  res.status(201).json({ analysis: record });
});

app.get('/api/ai-usage', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const usage = db.aiUsage
    .filter((u) => u.userId === req.userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50);
  res.json({ usage });
});

// ---------------------------------------------------------------------------
// User Settings & Privacy / Account Deletion
// ---------------------------------------------------------------------------
app.get('/api/settings', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const settings = db.userSettings.find((s) => s.userId === req.userId) ?? defaultUserSettings(req.userId!);
  res.json({ settings });
});

app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }
  const db = loadDb();
  const idx = db.userSettings.findIndex((s) => s.userId === req.userId);
  const current = idx >= 0 ? db.userSettings[idx] : defaultUserSettings(req.userId!);
  const updated = {
    ...current,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    db.userSettings[idx] = updated;
  } else {
    db.userSettings.push(updated);
  }
  saveDb(db);
  res.json({ settings: updated });
});

app.delete('/api/account', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const db = loadDb();
  const userFiles = db.uploadedFiles.filter((f) => f.userId === userId);
  userFiles.forEach((f) => deleteStoredUpload(f.storedName));
  db.uploadedFiles = db.uploadedFiles.filter((f) => f.userId !== userId);
  db.profiles = db.profiles.filter((p) => p.id !== userId);
  db.resumes = db.resumes.filter((r) => r.userId !== userId);
  db.coverLetters = db.coverLetters.filter((c) => c.userId !== userId);
  db.aiUsage = db.aiUsage.filter((u) => u.userId !== userId);
  db.jobAnalyses = db.jobAnalyses.filter((a) => a.userId !== userId);
  db.userSettings = db.userSettings.filter((s) => s.userId !== userId);
  saveDb(db);
  revokeUserSessions(userId);
  res.json({ ok: true });
});

// Ensure all unmatched /api/* requests and API errors return JSON (never HTML)
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const errObj = err as { statusCode?: number; status?: number; message?: string };
  const status = errObj?.statusCode || errObj?.status || 500;
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: errObj?.message || 'Unexpected server error.',
  });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Server
// ---------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    // Express runs Vite in middlewareMode without exposing Vite's standalone port 24678 socket.
    // Force Vite's HMR/WS client off so browsers don't fail connecting to a closed WebSocket.
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const searchStart = url.indexOf('?');
  const hashStart = url.indexOf('#');
  const search = searchStart >= 0 ? url.slice(searchStart + 1, hashStart >= 0 ? hashStart : undefined) : '';
  const hash = hashStart >= 0 ? url.slice(hashStart) : '';
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResumeCraft AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
