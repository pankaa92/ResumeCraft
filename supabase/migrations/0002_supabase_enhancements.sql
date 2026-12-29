-- ResumeCraft AI — Optional Enhancement Migration (run after 0001_initial_schema.sql)
-- 1. Stores imported original-file metadata on resumes
-- 2. Adds an atomic, RLS-safe delete_own_account() RPC for self-service account deletion

alter table public.resumes
  add column if not exists original_file jsonb;

-- Ensure all 12 built-in templates exist (safe/idempotent if already seeded)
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

-- Self-service account deletion using caller's verified auth.uid() only
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
