import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Mail, User as UserIcon } from 'lucide-react';
import type { AppRoute, UserProfile } from '../types/resume';
import { apiFetch } from '../lib/storage';
import { isSupabaseConfigured, sbResetPassword, sbSignIn, sbSignUp } from '../lib/supabase';

interface AuthPageProps {
  user: UserProfile | null;
  localResumeCount: number;
  onAuthSuccess: (token: string, user: UserProfile) => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  user,
  localResumeCount,
  onAuthSuccess,
  onSignOut,
  onNavigate,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        if (mode === 'recover') {
          const message = await sbResetPassword(email);
          setNotice(message);
        } else if (mode === 'register') {
          const res = await sbSignUp(fullName, email, password);
          if (res.needsEmailConfirmation || !res.user || !res.session) {
            setNotice('Account created! Please check your email inbox to confirm your account, then sign in.');
            setMode('login');
          } else {
            await onAuthSuccess(res.session.access_token, res.user);
          }
        } else {
          const res = await sbSignIn(email, password);
          await onAuthSuccess(res.session.access_token, res.user);
        }
      } else if (mode === 'recover') {
        const res = await apiFetch<{ message: string }>('/api/auth/recover', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setNotice(res.message);
      } else if (mode === 'register') {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password }),
        });
        await onAuthSuccess(res.token, res.user);
      } else {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        await onAuthSuccess(res.token, res.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8">
          <div className="flex items-center gap-3 text-[#0EA5A4]">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-sm font-semibold">Signed in</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-[#111827] dark:text-white">{user.fullName}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{user.email}</p>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            Your resumes synchronize automatically with your private account storage.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="rounded-lg bg-[#635BFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249F5] transition-colors"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => onSignOut()}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#111827] dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Continue as guest
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
          {mode === 'login' ? 'Sign in to sync' : mode === 'register' ? 'Create free account' : 'Recover password'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {mode === 'register' && localResumeCount > 0
            ? `Your ${localResumeCount} local guest resume(s) will be migrated safely without overwriting existing cloud files.`
            : 'Optional account sync keeps your resumes backed up across sessions and devices.'}
        </p>

        <div className="mt-6 flex gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {(['login', 'register', 'recover'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === tab
                  ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Register' : 'Recover'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</label>
              <div className="relative mt-1.5">
                <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Email</label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
              />
            </div>
          </div>

          {mode !== 'recover' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Password</label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/20"
                />
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {notice && (
            <div role="status" className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 px-3.5 py-2.5 text-xs font-medium text-teal-800 dark:text-teal-300">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#635BFF] py-2.5 text-sm font-semibold text-white hover:bg-[#5249F5] disabled:opacity-60 transition-colors"
          >
            {loading
              ? 'Please wait…'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account & Sync'
              : 'Send Recovery Instructions'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {isSupabaseConfigured
            ? 'Connected to Supabase Auth with Row Level Security so only your signed-in account can read or modify your resumes.'
            : 'Running in local account mode. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your hosting environment to connect directly to Supabase Auth & cloud sync.'}
        </div>
      </div>
    </div>
  );
};
