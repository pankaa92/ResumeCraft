import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun, Menu, X } from 'lucide-react';
import type {
  AIResultPayload,
  AIUsageRecord,
  AppRoute,
  CoverLetterRecord,
  JobAnalysisRecord,
  ResumeRecord,
  TemplateId,
  UserProfile,
  UserSettings,
} from './types/resume';
import { createId, createNewResume, TEMPLATES } from './lib/defaults';
import {
  apiFetch,
  clearAllLocalData,
  loadLocalAIUsage,
  loadLocalAnalyses,
  loadLocalCoverLetters,
  loadLocalResumes,
  loadLocalSettings,
  saveLocalAIUsage,
  saveLocalAnalyses,
  saveLocalCoverLetters,
  saveLocalResumes,
  saveLocalSettings,
} from './lib/storage';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  sbDeleteCoverLetter,
  sbDeleteOwnAccount,
  sbDeleteResume,
  sbEnsureProfile,
  sbGetActiveSession,
  sbInsertAIUsage,
  sbInsertJobAnalysis,
  sbListCoverLetters,
  sbListJobAnalyses,
  sbListResumes,
  sbLoadSettings,
  sbMigrateGuestData,
  sbSaveSettings,
  sbSignOut,
  sbUpsertCoverLetter,
  sbUpsertResume,
} from './lib/supabase';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstall';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ResumeWizardPage } from './pages/ResumeWizardPage';
import { ResumeEditorPage } from './pages/ResumeEditorPage';
import { TemplateGalleryPage } from './pages/TemplateGalleryPage';
import { ATSAnalyzerPage } from './pages/ATSAnalyzerPage';
import { CoverLettersPage } from './pages/CoverLettersPage';
import { SettingsPage } from './pages/SettingsPage';
import { ImportResumePage } from './pages/ImportResumePage';

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'dashboard', label: 'Dashboard' },
  { route: 'editor', label: 'Editor' },
  { route: 'templates', label: 'Templates' },
  { route: 'ats', label: 'ATS Analyzer' },
  { route: 'cover-letters', label: 'Cover Letters' },
  { route: 'settings', label: 'Settings' },
];

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Core local-first state
  const [settings, setSettings] = useState<UserSettings>(() => loadLocalSettings());
  const [resumes, setResumes] = useState<ResumeRecord[]>(() => loadLocalResumes());
  const [activeResumeId, setActiveResumeId] = useState<string | null>(() => {
    const initial = loadLocalResumes();
    return initial[0]?.id ?? null;
  });
  const [coverLetters, setCoverLetters] = useState<CoverLetterRecord[]>(() => loadLocalCoverLetters());
  const [analyses, setAnalyses] = useState<JobAnalysisRecord[]>(() => loadLocalAnalyses());
  const [aiUsage, setAIUsage] = useState<AIUsageRecord[]>(() => loadLocalAIUsage());

  // Auth session (Bearer token kept strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Undo/redo stacks per active editing session
  const [undoStack, setUndoStack] = useState<ResumeRecord[]>([]);
  const [redoStack, setRedoStack] = useState<ResumeRecord[]>([]);
  const [saveStatus, setSaveStatus] = useState('Saved locally');
  const syncTimerRef = useRef<number | null>(null);
  const hydratedSupabaseUserRef = useRef<string | null>(null);
  const resumesRef = useRef<ResumeRecord[]>(resumes);
  const coverLettersRef = useRef<CoverLetterRecord[]>(coverLetters);

  useEffect(() => {
    resumesRef.current = resumes;
  }, [resumes]);

  useEffect(() => {
    coverLettersRef.current = coverLetters;
  }, [coverLetters]);

  // Helper to hydrate cloud state for an authenticated Supabase user
  const hydrateSupabaseUser = useCallback(async (userId: string, migrateLocal: boolean) => {
    try {
      if (migrateLocal) {
        await sbMigrateGuestData(userId, resumesRef.current, coverLettersRef.current);
      }
      const [cloudSettings, cloudResumes, cloudLetters, cloudAnalyses] = await Promise.all([
        sbLoadSettings(userId),
        sbListResumes(userId),
        sbListCoverLetters(userId),
        sbListJobAnalyses(userId),
      ]);
      if (cloudSettings) {
        setSettings((prev) => ({ ...prev, ...cloudSettings }));
      }
      if (cloudResumes.length > 0) {
        setResumes(cloudResumes);
        setActiveResumeId((curr) => (curr && cloudResumes.some((r) => r.id === curr) ? curr : cloudResumes[0].id));
      }
      setCoverLetters(cloudLetters);
      setAnalyses(cloudAnalyses);
      setSaveStatus('Synced to Supabase');
    } catch {
      setSaveStatus('Saved locally');
    }
  }, []);

  // Restore active Supabase session & subscribe to auth state changes
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = getSupabaseClient();
    if (!sb) return;
    let active = true;

    void sbGetActiveSession().then(async (session) => {
      if (!active || !session) return;
      const profile = await sbEnsureProfile(session);
      if (!active) return;
      setAuthToken(session.access_token);
      setUser(profile);
      if (hydratedSupabaseUserRef.current !== profile.id) {
        hydratedSupabaseUserRef.current = profile.id;
        await hydrateSupabaseUser(profile.id, false);
      }
    });

    const { data: subscription } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        hydratedSupabaseUserRef.current = null;
        setAuthToken(null);
        setUser(null);
        setSaveStatus('Saved locally');
        return;
      }
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        setAuthToken(session.access_token);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [hydrateSupabaseUser]);

  // Keep Tailwind v4 dark mode synced with settings.theme
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveLocalSettings(settings);
  }, [settings]);

  // Persist local state reliably
  useEffect(() => {
    saveLocalResumes(resumes);
  }, [resumes]);

  useEffect(() => {
    saveLocalCoverLetters(coverLetters);
  }, [coverLetters]);

  useEffect(() => {
    saveLocalAnalyses(analyses);
  }, [analyses]);

  useEffect(() => {
    saveLocalAIUsage(aiUsage);
  }, [aiUsage]);

  const activeResume = useMemo(
    () => resumes.find((r) => r.id === activeResumeId) ?? resumes[0] ?? null,
    [resumes, activeResumeId]
  );

  const navigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'editor' && !activeResume) {
      const fresh = createNewResume({
        templateId: settings.defaultTemplateId,
        useSample: false,
      });
      setResumes((prev) => [fresh, ...prev]);
      setActiveResumeId(fresh.id);
    }
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const updateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        if (isSupabaseConfigured && user) {
          void sbSaveSettings(user.id, partial, next).catch(() => undefined);
        } else if (authToken) {
          void apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(partial) }, authToken).catch(() => undefined);
        }
        return next;
      });
    },
    [authToken, user]
  );

  const scheduleCloudSave = useCallback(
    (updated: ResumeRecord) => {
      if ((!authToken && !(isSupabaseConfigured && user)) || !settings.autosaveEnabled) return;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      setSaveStatus('Syncing…');
      syncTimerRef.current = window.setTimeout(async () => {
        try {
          if (isSupabaseConfigured && user) {
            const saved = await sbUpsertResume(user.id, updated);
            if (saved.id !== updated.id) {
              setResumes((prev) => prev.map((r) => (r.id === updated.id ? saved : r)));
              setActiveResumeId((curr) => (curr === updated.id ? saved.id : curr));
            }
            setSaveStatus('Synced to Supabase');
          } else if (authToken) {
            await apiFetch(
              `/api/resumes/${updated.id}`,
              {
                method: 'PUT',
                body: JSON.stringify({
                  title: updated.title,
                  content: updated.content,
                  design: updated.design,
                  sectionOrder: updated.sectionOrder,
                  hiddenSections: updated.hiddenSections,
                  version: updated.version,
                  versions: updated.versions,
                  originalFile: updated.originalFile ?? null,
                  completionScore: updated.completionScore,
                }),
              },
              authToken
            );
            setSaveStatus('Synced to cloud');
          }
        } catch {
          setSaveStatus('Saved locally');
        }
      }, 900);
    },
    [authToken, settings.autosaveEnabled, user]
  );

  const handleUpdateResume = useCallback(
    (next: ResumeRecord, recordHistory = true) => {
      setResumes((prev) => {
        const current = prev.find((r) => r.id === next.id);
        if (recordHistory && current) {
          setUndoStack((stack) => [...stack.slice(-24), current]);
          setRedoStack([]);
        }
        return prev.map((r) => (r.id === next.id ? next : r));
      });
      setSaveStatus(authToken ? 'Syncing…' : 'Saved locally');
      scheduleCloudSave(next);
    },
    [authToken, scheduleCloudSave]
  );

  const handleUndo = () => {
    if (undoStack.length === 0 || !activeResume) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, activeResume]);
    setResumes((list) => list.map((r) => (r.id === prevSnapshot.id ? prevSnapshot : r)));
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !activeResume) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, activeResume]);
    setResumes((list) => list.map((r) => (r.id === nextSnapshot.id ? nextSnapshot : r)));
  };

  const handleStartResume = (templateId: TemplateId = settings.defaultTemplateId, goWizard = true) => {
    const fresh = createNewResume({
      title: 'My Resume',
      templateId,
      useSample: false,
    });
    fresh.design.pageSize = settings.defaultPageSize;
    setResumes((prev) => [fresh, ...prev]);
    setActiveResumeId(fresh.id);
    setUndoStack([]);
    setRedoStack([]);
    if (isSupabaseConfigured && user) {
      void sbUpsertResume(user.id, fresh)
        .then((saved) => {
          setResumes((prev) => prev.map((r) => (r.id === fresh.id ? saved : r)));
          setActiveResumeId(saved.id);
        })
        .catch(() => undefined);
    } else if (authToken) {
      void apiFetch<{ resume: ResumeRecord }>(
        '/api/resumes',
        {
          method: 'POST',
          body: JSON.stringify({
            title: fresh.title,
            content: fresh.content,
            design: fresh.design,
            sectionOrder: fresh.sectionOrder,
            hiddenSections: fresh.hiddenSections,
            version: fresh.version,
            versions: fresh.versions,
            completionScore: fresh.completionScore,
          }),
        },
        authToken
      )
        .then((res) => {
          setResumes((prev) => prev.map((r) => (r.id === fresh.id ? { ...fresh, id: res.resume.id, userId: res.resume.userId } : r)));
          setActiveResumeId(res.resume.id);
        })
        .catch(() => undefined);
    }
    setRoute(goWizard ? 'wizard' : 'editor');
  };

  const handleDuplicate = (id: string) => {
    const source = resumes.find((r) => r.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: ResumeRecord = {
      ...structuredClone(source),
      id: createId('res'),
      title: `${source.title} (Copy)`,
      version: 1,
      versions: [],
      createdAt: now,
      updatedAt: now,
    };
    setResumes((prev) => [copy, ...prev]);
    if (isSupabaseConfigured && user) {
      void sbUpsertResume(user.id, copy)
        .then((saved) => {
          setResumes((prev) => prev.map((r) => (r.id === copy.id ? saved : r)));
        })
        .catch(() => undefined);
    }
  };

  const handleDelete = (id: string) => {
    setResumes((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (activeResumeId === id) {
        setActiveResumeId(next[0]?.id ?? null);
      }
      return next;
    });
    if (isSupabaseConfigured && user) {
      void sbDeleteResume(user.id, id).catch(() => undefined);
    } else if (authToken) {
      void apiFetch(`/api/resumes/${id}`, { method: 'DELETE' }, authToken).catch(() => undefined);
    }
  };

  const handleSaveSnapshot = () => {
    if (!activeResume) return;
    const snapshot = {
      version: activeResume.version,
      label: `Snapshot v${activeResume.version}`,
      savedAt: new Date().toISOString(),
      content: structuredClone(activeResume.content),
      design: structuredClone(activeResume.design),
    };
    handleUpdateResume(
      {
        ...activeResume,
        version: activeResume.version + 1,
        versions: [snapshot, ...activeResume.versions].slice(0, 15),
        updatedAt: new Date().toISOString(),
      },
      false
    );
  };

  const handleRestoreSnapshot = (versionNum: number) => {
    if (!activeResume) return;
    const snap = activeResume.versions.find((v) => v.version === versionNum);
    if (!snap) return;
    handleUpdateResume({
      ...activeResume,
      content: structuredClone(snap.content),
      design: structuredClone(snap.design),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLogAIUsage = (res: AIResultPayload) => {
    const entry: AIUsageRecord = {
      id: createId('ai'),
      userId: user?.id ?? null,
      task: res.task,
      provider: res.source,
      model: res.model,
      inputTokens: res.cached ? 0 : res.inputTokens,
      outputTokens: res.cached ? 0 : res.outputTokens,
      cached: res.cached,
      createdAt: new Date().toISOString(),
    };
    setAIUsage((prev) => [entry, ...prev].slice(0, 100));
    if (isSupabaseConfigured && user) {
      void sbInsertAIUsage(user.id, entry).catch(() => undefined);
    }
  };

  const handleAuthSuccess = async (token: string, profile: UserProfile) => {
    setAuthToken(token);
    setUser(profile);
    if (isSupabaseConfigured) {
      hydratedSupabaseUserRef.current = profile.id;
      await hydrateSupabaseUser(profile.id, true);
      setRoute('dashboard');
      return;
    }
    // Safely migrate local guest resumes into the cloud account without overwriting existing cloud data
    try {
      if (resumes.length > 0 || coverLetters.length > 0) {
        await apiFetch(
          '/api/sync/migrate',
          {
            method: 'POST',
            body: JSON.stringify({
              resumes: resumes.filter((r) => !r.userId),
              coverLetters: coverLetters.filter((c) => !c.userId),
            }),
          },
          token
        );
      }
      const cloudResumes = await apiFetch<{ resumes: ResumeRecord[] }>('/api/resumes', {}, token);
      if (cloudResumes.resumes.length > 0) {
        setResumes(cloudResumes.resumes);
        setActiveResumeId(cloudResumes.resumes[0].id);
      }
      const cloudLetters = await apiFetch<{ coverLetters: CoverLetterRecord[] }>('/api/cover-letters', {}, token);
      setCoverLetters(cloudLetters.coverLetters);
      const cloudAnalyses = await apiFetch<{ analyses: JobAnalysisRecord[] }>('/api/job-analyses', {}, token);
      setAnalyses(cloudAnalyses.analyses);
      setSaveStatus('Synced to cloud');
    } catch {
      setSaveStatus('Saved locally');
    }
    setRoute('dashboard');
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await sbSignOut().catch(() => undefined);
      hydratedSupabaseUserRef.current = null;
    } else if (authToken) {
      void apiFetch('/api/auth/logout', { method: 'POST' }, authToken).catch(() => undefined);
    }
    setAuthToken(null);
    setUser(null);
    setSaveStatus('Saved locally');
    setRoute('landing');
  };

  const handleDeleteAccount = async () => {
    if (isSupabaseConfigured && user) {
      await sbDeleteOwnAccount(user.id);
      hydratedSupabaseUserRef.current = null;
    } else if (authToken) {
      await apiFetch('/api/account', { method: 'DELETE' }, authToken);
    } else {
      return;
    }
    setAuthToken(null);
    setUser(null);
    clearAllLocalData();
    setResumes([]);
    setCoverLetters([]);
    setAnalyses([]);
    setAIUsage([]);
    setActiveResumeId(null);
    setRoute('landing');
  };

  // Landing Page uses its own strict 3-zone header
  if (route === 'landing') {
    return (
      <>
        <LandingPage
          theme={settings.theme}
          onToggleTheme={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
          onNavigate={navigate}
          onStartResume={(tpl) => handleStartResume(tpl, true)}
          hasExistingResumes={resumes.length > 0}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827] dark:bg-[#0B0F19] dark:text-slate-100">
      {/* Application Workspace Header */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="flex h-16 items-center justify-between gap-6 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="text-base font-extrabold tracking-tight text-[#111827] dark:text-white whitespace-nowrap shrink-0"
            >
              ResumeCraft AI
            </button>

            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = route === item.route || (item.route === 'editor' && route === 'wizard');
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => navigate(item.route)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-[#635BFF]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              aria-label="Toggle theme"
              onClick={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {settings.theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="hidden rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 sm:inline-flex whitespace-nowrap"
            >
              {user ? user.fullName.split(' ')[0] : 'Sign In'}
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                    route === item.route
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-[#635BFF]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="col-span-2 mt-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-center text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {user ? `Account (${user.email})` : 'Sign In / Cloud Sync'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Routed View */}
      <main>
        {route === 'auth' && (
          <AuthPage
            user={user}
            localResumeCount={resumes.filter((r) => !r.userId).length}
            onAuthSuccess={handleAuthSuccess}
            onSignOut={handleSignOut}
            onNavigate={navigate}
          />
        )}

        {route === 'dashboard' && (
          <DashboardPage
            resumes={resumes}
            user={user}
            onCreateBlank={() => handleStartResume(settings.defaultTemplateId, false)}
            onCreateFromWizard={() => handleStartResume(settings.defaultTemplateId, true)}
            onOpenImport={() => navigate('import')}
            onEdit={(id) => {
              setActiveResumeId(id);
              setUndoStack([]);
              setRedoStack([]);
              setRoute('editor');
            }}
            onDuplicate={handleDuplicate}
            onRename={(id, title) => {
              const target = resumes.find((r) => r.id === id);
              if (target) handleUpdateResume({ ...target, title, updatedAt: new Date().toISOString() }, false);
            }}
            onDelete={handleDelete}
            onOpenAuth={() => navigate('auth')}
            onOpenTemplates={() => navigate('templates')}
          />
        )}

        {route === 'import' && (
          <ImportResumePage
            settings={settings}
            authToken={authToken}
            userId={user?.id ?? null}
            onUpdateSettings={updateSettings}
            onCompleteImport={(imported, openEditor) => {
              setResumes((prev) => [imported, ...prev.filter((r) => r.id !== imported.id)]);
              setActiveResumeId(imported.id);
              setUndoStack([]);
              setRedoStack([]);
              if (isSupabaseConfigured && user) {
                void sbUpsertResume(user.id, imported)
                  .then((saved) => {
                    setResumes((prev) => prev.map((r) => (r.id === imported.id ? saved : r)));
                    setActiveResumeId(saved.id);
                  })
                  .catch(() => undefined);
              } else if (authToken) {
                void apiFetch<{ resume: ResumeRecord }>(
                  '/api/resumes',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      title: imported.title,
                      content: imported.content,
                      design: imported.design,
                      sectionOrder: imported.sectionOrder,
                      hiddenSections: imported.hiddenSections,
                      version: imported.version,
                      versions: imported.versions,
                      originalFile: imported.originalFile ?? null,
                      completionScore: imported.completionScore,
                    }),
                  },
                  authToken
                )
                  .then((res) => {
                    setResumes((prev) =>
                      prev.map((r) =>
                        r.id === imported.id ? { ...imported, id: res.resume.id, userId: res.resume.userId } : r
                      )
                    );
                    setActiveResumeId(res.resume.id);
                  })
                  .catch(() => undefined);
              }
              setRoute(openEditor ? 'editor' : 'dashboard');
            }}
            onCancel={() => navigate('dashboard')}
          />
        )}

        {route === 'wizard' && activeResume && (
          <ResumeWizardPage
            resume={activeResume}
            onUpdate={(next) => handleUpdateResume(next, true)}
            onFinishToEditor={() => setRoute('editor')}
            onCancel={() => setRoute('dashboard')}
          />
        )}

        {route === 'editor' && activeResume && (
          <ResumeEditorPage
            resume={activeResume}
            settings={settings}
            authToken={authToken}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            saveStatus={saveStatus}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onUpdate={handleUpdateResume}
            onSaveSnapshot={handleSaveSnapshot}
            onRestoreSnapshot={handleRestoreSnapshot}
            onLogAIUsage={handleLogAIUsage}
            onUpdateSettings={updateSettings}
            onNavigateATS={() => setRoute('ats')}
          />
        )}

        {route === 'templates' && (
          <TemplateGalleryPage
            activeResume={activeResume}
            onApplyTemplate={(tplId) => {
              if (!activeResume) return;
              const meta = TEMPLATES.find((t) => t.id === tplId) ?? TEMPLATES[0];
              handleUpdateResume({
                ...activeResume,
                design: {
                  ...activeResume.design,
                  templateId: tplId,
                  accentColor: meta.defaultAccent,
                  secondaryColor: meta.defaultSecondary ?? '#0F172A',
                  fontFamily: meta.defaultFont,
                  headerAlignment: tplId === 'executive' || tplId === 'ivy-league' ? 'center' : 'left',
                  ...(tplId === 'modern-profile' || tplId === 'elegant' ? { showPhoto: true, photoStyle: 'circle' } : {}),
                  ...(tplId === 'stylish' ? { backgroundStyle: 'corner-wave' } : {}),
                },
                updatedAt: new Date().toISOString(),
              });
              setRoute('editor');
            }}
            onStartWithTemplate={(tplId) => handleStartResume(tplId, true)}
          />
        )}

        {route === 'ats' && (
          <ATSAnalyzerPage
            resumes={resumes}
            activeResumeId={activeResumeId}
            history={analyses}
            onSaveAnalysis={(record) => {
              setAnalyses((prev) => [record, ...prev]);
              if (isSupabaseConfigured && user) {
                void sbInsertJobAnalysis(user.id, record).catch(() => undefined);
              } else if (authToken) {
                void apiFetch(
                  '/api/job-analyses',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      resumeId: record.resumeId,
                      jobTitle: record.jobTitle,
                      company: record.company,
                      jobDescription: record.jobDescription,
                      advisoryScore: record.advisoryScore,
                      result: record.result,
                    }),
                  },
                  authToken
                ).catch(() => undefined);
              }
            }}
            onOpenEditor={(id) => {
              setActiveResumeId(id);
              setRoute('editor');
            }}
          />
        )}

        {route === 'cover-letters' && (
          <CoverLettersPage
            resumes={resumes}
            coverLetters={coverLetters}
            settings={settings}
            authToken={authToken}
            onSaveLetter={(letter) => {
              setCoverLetters((prev) => [letter, ...prev]);
              if (isSupabaseConfigured && user) {
                void sbUpsertCoverLetter(user.id, letter)
                  .then((saved) => {
                    setCoverLetters((prev) => prev.map((c) => (c.id === letter.id ? saved : c)));
                  })
                  .catch(() => undefined);
              } else if (authToken) {
                void apiFetch(
                  '/api/cover-letters',
                  {
                    method: 'POST',
                    body: JSON.stringify(letter),
                  },
                  authToken
                ).catch(() => undefined);
              }
            }}
            onDeleteLetter={(id) => {
              setCoverLetters((prev) => prev.filter((c) => c.id !== id));
              if (isSupabaseConfigured && user) {
                void sbDeleteCoverLetter(user.id, id).catch(() => undefined);
              } else if (authToken) {
                void apiFetch(`/api/cover-letters/${id}`, { method: 'DELETE' }, authToken).catch(() => undefined);
              }
            }}
            onLogAIUsage={handleLogAIUsage}
            onUpdateSettings={updateSettings}
          />
        )}

        {route === 'settings' && (
          <SettingsPage
            user={user}
            settings={settings}
            aiUsage={aiUsage}
            onUpdateSettings={updateSettings}
            onClearLocalData={() => {
              clearAllLocalData();
              setResumes([]);
              setCoverLetters([]);
              setAnalyses([]);
              setAIUsage([]);
              setActiveResumeId(null);
            }}
            onDeleteAccount={handleDeleteAccount}
            onOpenAuth={() => navigate('auth')}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <OfflineIndicator />
    </div>
  );
}
