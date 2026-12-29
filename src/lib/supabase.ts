import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AIUsageRecord,
  CoverLetterRecord,
  JobAnalysisRecord,
  OriginalFileMetadata,
  ResumeRecord,
  SectionKey,
  TemplateId,
  UserProfile,
  UserSettings,
} from '../types/resume';
import { DEFAULT_SECTION_ORDER, DEFAULT_SETTINGS, ensureSectionOrder, TEMPLATES } from './defaults';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = isValidSupabaseUrl(rawUrl) && rawAnonKey.length > 20;

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!clientInstance) {
    clientInstance = createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clientInstance;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ensureUuid(id: string | null | undefined): string {
  if (id && UUID_REGEX.test(id)) return id;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function validTemplateId(id: string): TemplateId {
  return TEMPLATES.some((t) => t.id === id) ? (id as TemplateId) : 'minimal-ats';
}

function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === '42703' || err.code === 'PGRST204' || /original_file/i.test(err.message ?? '');
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------
export async function sbGetActiveSession(): Promise<Session | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.auth.getSession();
  if (error) return null;
  return data.session;
}

export async function sbSignUp(
  fullName: string,
  email: string,
  password: string
): Promise<{ user: UserProfile | null; session: Session | null; needsEmailConfirmation: boolean }> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const trimmedName = fullName.trim();
  const { data, error } = await sb.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: trimmedName },
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) throw new Error(error.message);

  if (!data.session || !data.user) {
    return { user: null, session: null, needsEmailConfirmation: true };
  }

  const profile = await sbEnsureProfile(data.session, trimmedName);
  return { user: profile, session: data.session, needsEmailConfirmation: false };
}

export async function sbSignIn(
  email: string,
  password: string
): Promise<{ user: UserProfile; session: Session }> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const { data, error } = await sb.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error || !data.session) {
    throw new Error(error?.message || 'Incorrect email or password.');
  }

  const profile = await sbEnsureProfile(data.session);
  return { user: profile, session: data.session };
}

export async function sbResetPassword(email: string): Promise<string> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  if (error) throw new Error(error.message);
  return 'If an account matches that email, a password reset link has been sent.';
}

export async function sbSignOut(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

// ---------------------------------------------------------------------------
// Profile & Settings
// ---------------------------------------------------------------------------
export async function sbEnsureProfile(session: Session, fallbackName?: string): Promise<UserProfile> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const authUser = session.user;
  const { data: existing } = await sb
    .from('profiles')
    .select('id, email, full_name, avatar_url, plan, ai_consent_granted, created_at')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id,
      email: existing.email,
      fullName: existing.full_name || fallbackName || authUser.email?.split('@')[0] || 'User',
      avatarUrl: existing.avatar_url ?? null,
      plan: existing.plan === 'premium' ? 'premium' : 'free',
      aiConsentGranted: Boolean(existing.ai_consent_granted),
      createdAt: existing.created_at,
    };
  }

  const metadataName =
    typeof authUser.user_metadata?.full_name === 'string' ? authUser.user_metadata.full_name.trim() : '';
  const fullName = fallbackName || metadataName || authUser.email?.split('@')[0] || 'User';

  const { data: created, error } = await sb
    .from('profiles')
    .upsert(
      {
        id: authUser.id,
        email: authUser.email ?? '',
        full_name: fullName,
        plan: 'free',
      },
      { onConflict: 'id' }
    )
    .select('id, email, full_name, avatar_url, plan, ai_consent_granted, created_at')
    .single();

  if (error || !created) {
    return {
      id: authUser.id,
      email: authUser.email ?? '',
      fullName,
      avatarUrl: null,
      plan: 'free',
      aiConsentGranted: false,
      createdAt: new Date().toISOString(),
    };
  }

  // Ensure default user_settings row exists
  await sb
    .from('user_settings')
    .upsert(
      {
        user_id: authUser.id,
        theme: DEFAULT_SETTINGS.theme,
        default_page_size: DEFAULT_SETTINGS.defaultPageSize,
        default_template_id: DEFAULT_SETTINGS.defaultTemplateId,
        ai_mode: DEFAULT_SETTINGS.aiMode,
        ai_consent_remembered: DEFAULT_SETTINGS.aiConsentRemembered,
        daily_token_limit: DEFAULT_SETTINGS.dailyTokenLimit,
        autosave_enabled: DEFAULT_SETTINGS.autosaveEnabled,
      },
      { onConflict: 'user_id', ignoreDuplicates: true }
    );

  return {
    id: created.id,
    email: created.email,
    fullName: created.full_name,
    avatarUrl: created.avatar_url ?? null,
    plan: created.plan === 'premium' ? 'premium' : 'free',
    aiConsentGranted: Boolean(created.ai_consent_granted),
    createdAt: created.created_at,
  };
}

export async function sbLoadSettings(userId: string): Promise<UserSettings | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from('user_settings')
    .select('theme, default_page_size, default_template_id, ai_mode, ai_consent_remembered, daily_token_limit, autosave_enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    theme: data.theme === 'dark' ? 'dark' : 'light',
    defaultPageSize: data.default_page_size === 'LETTER' ? 'LETTER' : 'A4',
    defaultTemplateId: validTemplateId(data.default_template_id),
    aiMode: data.ai_mode === 'local' ? 'local' : 'hybrid',
    aiConsentRemembered: Boolean(data.ai_consent_remembered),
    dailyTokenLimit: Number(data.daily_token_limit) || DEFAULT_SETTINGS.dailyTokenLimit,
    autosaveEnabled: data.autosave_enabled !== false,
  };
}

export async function sbSaveSettings(userId: string, partial: Partial<UserSettings>, full: UserSettings): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  const merged = { ...full, ...partial };
  await sb.from('user_settings').upsert(
    {
      user_id: userId,
      theme: merged.theme,
      default_page_size: merged.defaultPageSize,
      default_template_id: validTemplateId(merged.defaultTemplateId),
      ai_mode: merged.aiMode,
      ai_consent_remembered: merged.aiConsentRemembered,
      daily_token_limit: merged.dailyTokenLimit,
      autosave_enabled: merged.autosaveEnabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
}

// ---------------------------------------------------------------------------
// Resumes
// ---------------------------------------------------------------------------
function mapRowToResume(row: Record<string, unknown>): ResumeRecord {
  const rawOrder = Array.isArray(row.section_order) ? (row.section_order as SectionKey[]) : DEFAULT_SECTION_ORDER;
  const rawHidden = Array.isArray(row.hidden_sections) ? (row.hidden_sections as SectionKey[]) : [];
  return {
    id: String(row.id),
    userId: typeof row.user_id === 'string' ? row.user_id : null,
    title: typeof row.title === 'string' ? row.title : 'Untitled Resume',
    content: (row.content as ResumeRecord['content']) ?? ({} as ResumeRecord['content']),
    design: (row.design as ResumeRecord['design']) ?? ({ templateId: 'minimal-ats' } as ResumeRecord['design']),
    sectionOrder: ensureSectionOrder(rawOrder),
    hiddenSections: rawHidden,
    version: Number(row.version) || 1,
    versions: Array.isArray(row.versions) ? (row.versions as ResumeRecord['versions']) : [],
    originalFile: (row.original_file as OriginalFileMetadata | null | undefined) ?? null,
    completionScore: Number(row.completion_score) || 0,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function sbListResumes(userId: string): Promise<ResumeRecord[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];

  const { data, error } = await sb
    .from('resumes')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapRowToResume(row as Record<string, unknown>));
}

export async function sbUpsertResume(userId: string, resume: ResumeRecord): Promise<ResumeRecord> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const id = ensureUuid(resume.id);
  const templateId = validTemplateId(resume.design.templateId);
  const updatedAt = new Date().toISOString();

  const basePayload = {
    id,
    user_id: userId,
    title: resume.title.slice(0, 160),
    template_id: templateId,
    content: resume.content,
    design: resume.design,
    section_order: resume.sectionOrder,
    hidden_sections: resume.hiddenSections,
    version: resume.version,
    versions: resume.versions.slice(0, 20),
    completion_score: Math.max(0, Math.min(100, Math.round(resume.completionScore))),
    updated_at: updatedAt,
  };

  // Attempt write including original_file JSONB; gracefully fall back if migration 0002 has not been run yet
  let res = await sb
    .from('resumes')
    .upsert({ ...basePayload, original_file: resume.originalFile ?? null }, { onConflict: 'id' })
    .select('*')
    .single();

  if (isMissingColumnError(res.error)) {
    res = await sb.from('resumes').upsert(basePayload, { onConflict: 'id' }).select('*').single();
  }

  if (res.error || !res.data) {
    throw new Error(res.error?.message || 'Failed to save resume to Supabase.');
  }

  return mapRowToResume(res.data as Record<string, unknown>);
}

export async function sbDeleteResume(userId: string, resumeId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !UUID_REGEX.test(resumeId)) return;
  await sb.from('resumes').delete().eq('id', resumeId).eq('user_id', userId);
}

// ---------------------------------------------------------------------------
// Cover Letters
// ---------------------------------------------------------------------------
function mapRowToCoverLetter(row: Record<string, unknown>): CoverLetterRecord {
  const rawTone = String(row.tone ?? 'professional');
  const tone: CoverLetterRecord['tone'] =
    rawTone === 'confident' || rawTone === 'concise' || rawTone === 'warm' ? rawTone : 'professional';
  return {
    id: String(row.id),
    userId: typeof row.user_id === 'string' ? row.user_id : null,
    resumeId: typeof row.resume_id === 'string' ? row.resume_id : null,
    title: typeof row.title === 'string' ? row.title : 'Cover Letter',
    company: typeof row.company === 'string' ? row.company : '',
    roleTitle: typeof row.role_title === 'string' ? row.role_title : '',
    recipientName: typeof row.recipient_name === 'string' ? row.recipient_name : '',
    jobDescription: typeof row.job_description === 'string' ? row.job_description : '',
    body: typeof row.body === 'string' ? row.body : '',
    tone,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function sbListCoverLetters(userId: string): Promise<CoverLetterRecord[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from('cover_letters')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapRowToCoverLetter(row as Record<string, unknown>));
}

export async function sbUpsertCoverLetter(
  userId: string,
  letter: CoverLetterRecord
): Promise<CoverLetterRecord> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');

  const payload = {
    id: ensureUuid(letter.id),
    user_id: userId,
    resume_id: letter.resumeId && UUID_REGEX.test(letter.resumeId) ? letter.resumeId : null,
    title: letter.title.slice(0, 160),
    company: letter.company.slice(0, 160),
    role_title: letter.roleTitle.slice(0, 160),
    recipient_name: letter.recipientName.slice(0, 160),
    job_description: letter.jobDescription.slice(0, 8000),
    body: letter.body.slice(0, 12000),
    tone: letter.tone,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await sb
    .from('cover_letters')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to save cover letter.');
  return mapRowToCoverLetter(data as Record<string, unknown>);
}

export async function sbDeleteCoverLetter(userId: string, letterId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !UUID_REGEX.test(letterId)) return;
  await sb.from('cover_letters').delete().eq('id', letterId).eq('user_id', userId);
}

// ---------------------------------------------------------------------------
// Job Analyses & AI Usage
// ---------------------------------------------------------------------------
export async function sbListJobAnalyses(userId: string): Promise<JobAnalysisRecord[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from('job_analyses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: typeof row.user_id === 'string' ? row.user_id : null,
    resumeId: typeof row.resume_id === 'string' ? row.resume_id : null,
    jobTitle: typeof row.job_title === 'string' ? row.job_title : '',
    company: typeof row.company === 'string' ? row.company : '',
    jobDescription: typeof row.job_description === 'string' ? row.job_description : '',
    advisoryScore: Number(row.advisory_score) || 0,
    result: row.result as JobAnalysisRecord['result'],
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  }));
}

export async function sbInsertJobAnalysis(userId: string, record: JobAnalysisRecord): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from('job_analyses').insert({
    id: ensureUuid(record.id),
    user_id: userId,
    resume_id: record.resumeId && UUID_REGEX.test(record.resumeId) ? record.resumeId : null,
    job_title: record.jobTitle.slice(0, 160),
    company: record.company.slice(0, 160),
    job_description: record.jobDescription.slice(0, 12000),
    advisory_score: Math.max(0, Math.min(100, Math.round(record.advisoryScore))),
    result: record.result,
  });
}

export async function sbInsertAIUsage(userId: string, entry: AIUsageRecord): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from('ai_usage').insert({
    user_id: userId,
    task: entry.task,
    provider: entry.provider,
    model: entry.model,
    input_tokens: entry.inputTokens,
    output_tokens: entry.outputTokens,
    cached: entry.cached,
  });
}

// ---------------------------------------------------------------------------
// Safe Guest Migration & Account Deletion
// ---------------------------------------------------------------------------
export async function sbMigrateGuestData(
  userId: string,
  localResumes: ResumeRecord[],
  localCoverLetters: CoverLetterRecord[]
): Promise<void> {
  const guestResumes = localResumes.filter((r) => !r.userId);
  const idMap = new Map<string, string>();
  for (const r of guestResumes) {
    const newId = ensureUuid(r.id);
    idMap.set(r.id, newId);
    await sbUpsertResume(userId, { ...r, id: newId, userId });
  }

  const guestLetters = localCoverLetters.filter((c) => !c.userId);
  for (const c of guestLetters) {
    const mappedResumeId = c.resumeId ? idMap.get(c.resumeId) ?? c.resumeId : null;
    await sbUpsertCoverLetter(userId, { ...c, id: ensureUuid(c.id), resumeId: mappedResumeId, userId });
  }
}

export async function sbDeleteOwnAccount(userId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;

  // Prefer atomic RPC deleting both user rows and auth.users entry when migration 0002 is installed
  const { error: rpcError } = await sb.rpc('delete_own_account');
  if (rpcError) {
    // Fallback: delete all RLS-owned data tables directly
    await sb.from('job_analyses').delete().eq('user_id', userId);
    await sb.from('cover_letters').delete().eq('user_id', userId);
    await sb.from('ai_usage').delete().eq('user_id', userId);
    await sb.from('resumes').delete().eq('user_id', userId);
    await sb.from('user_settings').delete().eq('user_id', userId);
    await sb.from('profiles').delete().eq('id', userId);
  }

  await sb.auth.signOut();
}
