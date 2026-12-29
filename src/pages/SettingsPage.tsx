import React, { useState } from 'react';
import { Moon, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import type { AIUsageRecord, PageSize, TemplateId, UserProfile, UserSettings } from '../types/resume';
import { TEMPLATES } from '../lib/defaults';
import { PWAInstallButton } from '../components/PWAInstall';

interface SettingsPageProps {
  user: UserProfile | null;
  settings: UserSettings;
  aiUsage: AIUsageRecord[];
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onClearLocalData: () => void;
  onDeleteAccount: () => Promise<void>;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  settings,
  aiUsage,
  onUpdateSettings,
  onClearLocalData,
  onDeleteAccount,
  onOpenAuth,
  onSignOut,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const totalTokens = aiUsage.reduce((acc, u) => acc + u.inputTokens + u.outputTokens, 0);
  const cachedHits = aiUsage.filter((u) => u.cached).length;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
          Settings &amp; Privacy
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage appearance, default document preferences, AI consent, token limits, and data deletion.
        </p>
      </div>

      {/* Preferences */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
        <h2 className="text-sm font-bold text-[#111827] dark:text-white">Workspace Preferences</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Appearance</label>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
              className="inline-flex w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-[#111827] dark:text-white"
            >
              <span>{settings.theme === 'light' ? 'Light Mode' : 'Dark Mode'}</span>
              {settings.theme === 'light' ? <Moon className="h-4 w-4 text-slate-500" /> : <Sun className="h-4 w-4 text-amber-400" />}
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Default Page Size</label>
            <select
              value={settings.defaultPageSize}
              onChange={(e) => onUpdateSettings({ defaultPageSize: e.target.value as PageSize })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="LETTER">US Letter (8.5 × 11 in)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Default Template</label>
            <select
              value={settings.defaultTemplateId}
              onChange={(e) => onUpdateSettings({ defaultTemplateId: e.target.value as TemplateId })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#111827] dark:text-white"
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Daily AI Token Limit</label>
            <input
              type="number"
              min={1000}
              max={500000}
              step={5000}
              value={settings.dailyTokenLimit}
              onChange={(e) => onUpdateSettings({ dailyTokenLimit: Number(e.target.value) || 100000 })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-sm tabular-nums text-[#111827] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.autosaveEnabled}
              onChange={(e) => onUpdateSettings({ autosaveEnabled: e.target.checked })}
            />
            Automatic saving enabled
          </label>
          <PWAInstallButton />
        </div>
      </div>

      {/* Hybrid AI Consent & Token Optimization */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0EA5A4]" />
          <h2 className="text-sm font-bold text-[#111827] dark:text-white">AI Privacy &amp; Token Usage</h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Assistant Mode</div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Local Mode runs offline with zero external requests. Hybrid Mode uses server-side Gemini only after consent.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onUpdateSettings({ aiMode: 'local' })}
              className={`rounded-md px-3 py-1.5 ${settings.aiMode === 'local' ? 'bg-white dark:bg-slate-900 text-[#0EA5A4] shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
            >
              Local Only
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ aiMode: 'hybrid' })}
              className={`rounded-md px-3 py-1.5 ${settings.aiMode === 'hybrid' ? 'bg-white dark:bg-slate-900 text-[#635BFF] shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
            >
              Hybrid AI
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={settings.aiConsentRemembered}
            onChange={(e) => onUpdateSettings({ aiConsentRemembered: e.target.checked })}
          />
          Remember my consent to send trimmed resume excerpts to the server AI provider
        </label>

        <div className="grid grid-cols-3 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs">
          <div>
            <div className="text-slate-500">Requests Logged</div>
            <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#111827] dark:text-white">
              {aiUsage.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Cached / Local Hits</div>
            <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#0EA5A4]">
              {cachedHits}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Tokens Consumed</div>
            <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#635BFF]">
              {totalTokens}
            </div>
          </div>
        </div>
      </div>

      {/* Account & Data Deletion */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
        <h2 className="text-sm font-bold text-[#111827] dark:text-white">Account &amp; Data Control</h2>

        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#111827] dark:text-white">{user.fullName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{user.email} · Private cloud sync enabled</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              You are currently working in guest mode. All documents are stored locally in your browser.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5]"
            >
              Create Account / Sign In
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 dark:border-slate-800 pt-5">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 px-4 py-2 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Local Browser Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-red-600">Erase all local resumes?</span>
              <button
                type="button"
                onClick={() => {
                  onClearLocalData();
                  setConfirmClear(false);
                  setStatusMessage('All local browser data cleared.');
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-xs font-medium text-slate-500"
              >
                Cancel
              </button>
            </div>
          )}

          {user && !confirmDeleteAccount && (
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Delete Cloud Account
            </button>
          )}
          {user && confirmDeleteAccount && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-red-600">Permanently delete account?</span>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteAccount();
                  setConfirmDeleteAccount(false);
                  setStatusMessage('Cloud account and all associated records deleted.');
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="text-xs font-medium text-slate-500"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <p role="status" className="text-xs font-semibold text-[#0EA5A4]">
            {statusMessage}
          </p>
        )}
      </div>
    </div>
  );
};
