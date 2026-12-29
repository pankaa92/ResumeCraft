import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  plan: 'free' | 'premium';
  aiConsentGranted: boolean;
  aiConsentAt: string | null;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
}

export interface StoredResume {
  id: string;
  userId: string;
  title: string;
  content: Record<string, unknown>;
  design: Record<string, unknown>;
  sectionOrder: string[];
  hiddenSections: string[];
  version: number;
  versions: Array<Record<string, unknown>>;
  originalFile?: Record<string, unknown> | null;
  completionScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredCoverLetter {
  id: string;
  userId: string;
  resumeId: string | null;
  title: string;
  company: string;
  roleTitle: string;
  recipientName: string;
  jobDescription: string;
  body: string;
  tone: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAIUsage {
  id: string;
  userId: string | null;
  task: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cached: boolean;
  createdAt: string;
}

export interface StoredJobAnalysis {
  id: string;
  userId: string;
  resumeId: string | null;
  jobTitle: string;
  company: string;
  jobDescription: string;
  advisoryScore: number;
  result: Record<string, unknown>;
  createdAt: string;
}

export interface StoredUserSettings {
  userId: string;
  theme: 'light' | 'dark';
  defaultPageSize: 'A4' | 'LETTER';
  defaultTemplateId: string;
  aiMode: 'local' | 'hybrid';
  aiConsentRemembered: boolean;
  dailyTokenLimit: number;
  autosaveEnabled: boolean;
  updatedAt: string;
}

export interface StoredUploadedFile {
  id: string;
  userId: string | null;
  guestTokenHash: string | null;
  originalName: string;
  storedName: string;
  mimeType: string;
  ext: 'pdf' | 'docx' | 'doc';
  sizeBytes: number;
  sha256: string;
  pageCount: number;
  usedOcr: boolean;
  uploadedAt: string;
}

interface DatabaseSchema {
  profiles: StoredProfile[];
  resumes: StoredResume[];
  coverLetters: StoredCoverLetter[];
  aiUsage: StoredAIUsage[];
  jobAnalyses: StoredJobAnalysis[];
  userSettings: StoredUserSettings[];
  uploadedFiles: StoredUploadedFile[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'resumecraft-store.json');

const EMPTY_DB: DatabaseSchema = {
  profiles: [],
  resumes: [],
  coverLetters: [],
  aiUsage: [],
  jobAnalyses: [],
  userSettings: [],
  uploadedFiles: [],
};

// In-memory active session registry keyed by SHA-256 hash of bearer token
const activeSessions = new Map<string, StoredSession>();

// Ephemeral fallback secret for signing/hashing if none configured in env
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    saveDb(EMPTY_DB);
    return structuredClone(EMPTY_DB);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      resumes: Array.isArray(parsed.resumes) ? parsed.resumes : [],
      coverLetters: Array.isArray(parsed.coverLetters) ? parsed.coverLetters : [],
      aiUsage: Array.isArray(parsed.aiUsage) ? parsed.aiUsage : [],
      jobAnalyses: Array.isArray(parsed.jobAnalyses) ? parsed.jobAnalyses : [],
      userSettings: Array.isArray(parsed.userSettings) ? parsed.userSettings : [],
      uploadedFiles: Array.isArray(parsed.uploadedFiles) ? parsed.uploadedFiles : [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

export function saveDb(db: DatabaseSchema): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  activeSessions.set(tokenHash, {
    tokenHash,
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function verifySession(token: string | null | undefined): string | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = activeSessions.get(tokenHash);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    activeSessions.delete(tokenHash);
    return null;
  }
  return session.userId;
}

export function revokeSession(token: string | null | undefined): void {
  if (!token) return;
  activeSessions.delete(hashToken(token));
}

export function revokeUserSessions(userId: string): void {
  for (const [key, session] of activeSessions.entries()) {
    if (session.userId === userId) {
      activeSessions.delete(key);
    }
  }
}

export function toPublicProfile(profile: StoredProfile) {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    avatarUrl: profile.avatarUrl,
    plan: profile.plan,
    aiConsentGranted: profile.aiConsentGranted,
    createdAt: profile.createdAt,
  };
}

export function defaultUserSettings(userId: string): StoredUserSettings {
  return {
    userId,
    theme: 'light',
    defaultPageSize: 'A4',
    defaultTemplateId: 'minimal-ats',
    aiMode: 'hybrid',
    aiConsentRemembered: false,
    dailyTokenLimit: Number(process.env.AI_MAX_DAILY_TOKENS) || 100000,
    autosaveEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}
