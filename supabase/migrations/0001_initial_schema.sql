-- ResumeCraft AI — Supabase / PostgreSQL Initial Schema & RLS Policies
-- All 7 core tables: profiles, resumes, templates, cover_letters, ai_usage, job_analyses, user_settings

create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  ai_consent_granted boolean not null default false,
  ai_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can delete own profile" on public.profiles for delete using (auth.uid() = id);

-- 2. templates
create table if not exists public.templates (
  id text primary key,
  name text not null,
  description text not null,
  ats_friendly boolean not null default true,
  category text not null,
  default_accent text not null default '#635BFF',
  default_font text not null default 'Manrope',
  is_premium boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.templates enable row level security;
create policy "Templates are publicly readable" on public.templates for select using (true);

-- 3. resumes (validated structured JSONB content with version history)
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  template_id text not null references public.templates(id),
  content jsonb not null default '{}'::jsonb,
  design jsonb not null default '{}'::jsonb,
  section_order jsonb not null default '[]'::jsonb,
  hidden_sections jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  versions jsonb not null default '[]'::jsonb,
  completion_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resumes_user_id on public.resumes(user_id);
alter table public.resumes enable row level security;
create policy "Users manage own resumes" on public.resumes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. cover_letters
create table if not exists public.cover_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  title text not null,
  company text not null default '',
  role_title text not null default '',
  recipient_name text not null default '',
  job_description text not null default '',
  body text not null default '',
  tone text not null default 'professional',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cover_letters_user_id on public.cover_letters(user_id);
alter table public.cover_letters enable row level security;
create policy "Users manage own cover letters" on public.cover_letters for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. ai_usage
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  task text not null,
  provider text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cached boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_user_id on public.ai_usage(user_id);
alter table public.ai_usage enable row level security;
create policy "Users read own AI usage" on public.ai_usage for select using (auth.uid() = user_id);
create policy "Users insert own AI usage" on public.ai_usage for insert with check (auth.uid() = user_id);

-- 6. job_analyses
create table if not exists public.job_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  job_title text not null default '',
  company text not null default '',
  job_description text not null,
  advisory_score integer not null default 0,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_analyses_user_id on public.job_analyses(user_id);
alter table public.job_analyses enable row level security;
create policy "Users manage own job analyses" on public.job_analyses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7. user_settings
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  default_page_size text not null default 'A4' check (default_page_size in ('A4', 'LETTER')),
  default_template_id text not null default 'minimal-ats',
  ai_mode text not null default 'hybrid' check (ai_mode in ('local', 'hybrid')),
  ai_consent_remembered boolean not null default false,
  daily_token_limit integer not null default 50000,
  autosave_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
create policy "Users manage own settings" on public.user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Seed all 12 built-in resume templates
insert into public.templates (id, name, description, ats_friendly, category, default_accent, default_font)
values
  ('minimal-ats', 'Minimal ATS', 'Single-column linear layout engineered for clean automated parsing and maximum readability.', true, 'ATS-First', '#111827', 'Plus Jakarta Sans'),
  ('corporate', 'Corporate', 'Structured executive hierarchy with balanced dividers for finance, consulting, and enterprise roles.', true, 'Business', '#1E3A5F', 'Manrope'),
  ('creative', 'Creative', 'Editorial split header and refined accent rules suited for product designers and brand leaders.', false, 'Design', '#635BFF', 'Manrope'),
  ('fresher', 'Fresher', 'Education and projects foregrounded cleanly for graduates, interns, and early-career professionals.', true, 'Entry Level', '#0EA5A4', 'DM Sans'),
  ('executive', 'Executive', 'Distinguished serif-forward composition tailored for directors, VPs, and C-suite leadership.', true, 'Leadership', '#111827', 'Source Serif 4'),
  ('developer', 'Developer', 'Compact technical grid highlighting stack proficiency, systems architecture, and open-source links.', true, 'Engineering', '#0F172A', 'JetBrains Mono'),
  ('modern-profile', 'Modern Profile', 'Airy two-column profile pairing a soft organic photo frame, tinted title banner, icon-badge section headers, dot-separated skills, and visual language meters.', false, 'Modern', '#6E85E6', 'Plus Jakarta Sans'),
  ('double-column', 'Double Column', 'Enhancv-inspired split pairing a generous primary history column with a crisp right sidebar for strengths, skills, time chart, and achievements.', false, 'Modern', '#0D9488', 'Plus Jakarta Sans'),
  ('timeline', 'Timeline', 'Chronological layout featuring a clean vertical progression rail with milestone markers that highlights promotions and career trajectory.', true, 'Career Growth', '#2563EB', 'Manrope'),
  ('ivy-league', 'Ivy League', 'Disciplined single-column academic and institutional layout with centered masthead, crisp uppercase rules, and right-aligned tabular dates.', true, 'Classic', '#111827', 'Lora'),
  ('elegant', 'Elegant', 'Refined editorial composition pairing a rich solid-color sidebar with crisp white metadata, serif main headings, and elevated breathing room.', false, 'Executive', '#1E3A5F', 'Source Serif 4'),
  ('stylish', 'Stylish', 'Modern header framed with an angled geometric corner accent, two-tone title hierarchy, and structured skill chip blocks.', false, 'Creative', '#4F46E5', 'DM Sans')
on conflict (id) do nothing;
