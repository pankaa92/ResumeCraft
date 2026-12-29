import type {
  AIUsageRecord,
  CoverLetterRecord,
  JobAnalysisRecord,
  ResumeRecord,
  UserSettings,
} from '../types/resume';
import { createNewResume, DEFAULT_SETTINGS } from './defaults';

const KEYS = {
  resumes: 'resumecraft_resumes_v1',
  coverLetters: 'resumecraft_cover_letters_v1',
  analyses: 'resumecraft_job_analyses_v1',
  aiUsage: 'resumecraft_ai_usage_v1',
  settings: 'resumecraft_settings_v1',
  seeded: 'resumecraft_seeded_v1',
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully handle storage quota limits
  }
}

export function loadLocalResumes(): ResumeRecord[] {
  const existing = readJSON<ResumeRecord[]>(KEYS.resumes, []);
  if (existing.length > 0) return existing;
  const alreadySeeded = window.localStorage.getItem(KEYS.seeded);
  if (!alreadySeeded) {
    const sample = createNewResume({
      title: 'Senior Product Engineer Resume',
      templateId: 'minimal-ats',
      useSample: true,
    });
    writeJSON(KEYS.resumes, [sample]);
    window.localStorage.setItem(KEYS.seeded, 'true');
    return [sample];
  }
  return [];
}

export function saveLocalResumes(resumes: ResumeRecord[]): void {
  writeJSON(KEYS.resumes, resumes);
}

export function loadLocalCoverLetters(): CoverLetterRecord[] {
  return readJSON<CoverLetterRecord[]>(KEYS.coverLetters, []);
}

export function saveLocalCoverLetters(letters: CoverLetterRecord[]): void {
  writeJSON(KEYS.coverLetters, letters);
}

export function loadLocalAnalyses(): JobAnalysisRecord[] {
  return readJSON<JobAnalysisRecord[]>(KEYS.analyses, []);
}

export function saveLocalAnalyses(analyses: JobAnalysisRecord[]): void {
  writeJSON(KEYS.analyses, analyses);
}

export function loadLocalAIUsage(): AIUsageRecord[] {
  return readJSON<AIUsageRecord[]>(KEYS.aiUsage, []);
}

export function saveLocalAIUsage(usage: AIUsageRecord[]): void {
  writeJSON(KEYS.aiUsage, usage.slice(0, 100));
}

export function loadLocalSettings(): UserSettings {
  return { ...DEFAULT_SETTINGS, ...readJSON<Partial<UserSettings>>(KEYS.settings, {}) };
}

export function saveLocalSettings(settings: UserSettings): void {
  writeJSON(KEYS.settings, settings);
}

export function clearAllLocalData(): void {
  Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  window.localStorage.setItem(KEYS.seeded, 'true');
}

/**
 * In-memory Bearer token helper (never persisted to localStorage).
 */
export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = typeof data?.error === 'string' ? data.error : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}
