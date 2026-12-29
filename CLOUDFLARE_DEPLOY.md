# Hosting ResumeCraft AI on Cloudflare Pages

This project is pre-configured for **Cloudflare Pages** with:
- `wrangler.toml` (`pages_build_output_dir = "dist"`)
- `public/_redirects` (SPA deep-link fallback to `index.html`)
- `public/_headers` (security headers + PWA-safe caching for `sw.js` and `index.html`)
- `functions/api/health.ts` and `functions/api/ai/generate.ts` (optional Cloudflare Pages Functions for server-side Gemini AI using `GEMINI_API_KEY`)
- `supabase/migrations/0001_initial_schema.sql` (updated to seed all **12 templates**)

## What works immediately on Cloudflare Pages (Free Tier)
- All **12 resume templates**, **15 sections**, drag-and-drop reordering, paired color palettes, photo styles, background styles, and column ratio controls
- Direct client-side **PDF export** (A4 & US Letter) + Print/HTML export
- Offline-capable **PWA** install & caching
- Local storage persistence (resumes, cover letters, settings, versions)
- Deterministic **ATS Analyzer** & offline **Local AI / Local Resume Parser**
- Server-side **Gemini AI** (`/api/ai/generate`) as soon as you add `GEMINI_API_KEY` in Cloudflare Pages

## Supabase Auth & Cloud Sync Setup
The frontend now natively supports **Supabase Auth & PostgreSQL** via `@supabase/supabase-js`.

1. Open your Supabase project → **SQL Editor → New Query** and run:
   - `supabase/migrations/0001_initial_schema.sql` *(creates all 7 tables, RLS policies, and seeds all 12 templates)*
   - `supabase/migrations/0002_supabase_enhancements.sql` *(adds `original_file` metadata storage and safe `delete_own_account()` RPC)*
2. In Supabase → **Project Settings → API**, copy:
   - **Project URL**
   - **anon / public key** *(never copy the `service_role` key into frontend variables)*
3. In **Cloudflare Pages → Settings → Variables and Secrets**, add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon/public key
   - `GEMINI_API_KEY` *(Secret, optional)* = your Gemini API key for live AI
4. In Supabase → **Authentication → URL Configuration**:
   - Set **Site URL** to `https://<your-site>.pages.dev`
   - Add `https://<your-site>.pages.dev` to **Redirect URLs**
5. **Redeploy** Cloudflare Pages so Vite bakes the `VITE_SUPABASE_*` variables into the client bundle.

## What does NOT run natively inside Cloudflare Pages Functions
The Express server (`server.ts`) uses Node.js disk storage (`fs`), `pdf-parse`, `word-extractor`, and `multer` for server-side PDF/DOCX/DOC file parsing, OCR extraction, and disk downloads of original uploaded files.
If you need server-side file parsing & OCR in production, deploy `server.ts` separately on a Node host (Render, Railway, or Fly.io).

## Option 1: Deploy via Cloudflare Dashboard (Recommended)
1. Push this repository to **GitHub** or **GitLab**.
2. Open the [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select your repository and configure:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and optionally `GEMINI_API_KEY` (as a **Secret**).
5. Click **Save and Deploy**.

## Option 2: Deploy via Wrangler CLI
```bash
npm run build
npx wrangler pages deploy dist --project-name=resumecraft-ai
```
Then add your `GEMINI_API_KEY` secret once:
```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name=resumecraft-ai
```

## Notes
- Never put `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` into any `VITE_*` variable (variables starting with `VITE_` are exposed to the browser bundle).
- After deploying, visit `https://<your-site>.pages.dev/api/health` to confirm `{ "ok": true, "runtime": "cloudflare-pages", "aiConfigured": true/false }`.
