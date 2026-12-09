# InTech — Technology Events & Opportunities Platform

InTech is a full-stack React (JavaScript) + Express + Supabase application for discovering verified technology hackathons, conferences, workshops, coding competitions, and fellowships across Nigeria, Africa, and global ecosystems.

## Key Capabilities

- **Public Discovery**: Browse approved upcoming opportunities, filter by category, format, date range, location, and pricing, and inspect official organizer websites.
- **Supabase Authentication & Profiles**: Email/password registration, login, password reset, reliable database profile triggers, and shareable public participation timelines (`/u/:username`).
- **My Budget**: Persistent opportunity planner in Supabase PostgreSQL (with safe guest `localStorage` merge upon sign-in) tracking verified ticket totals and deadlines.
- **Event Submission & Storage**: Multi-image event upload to Supabase Storage (`event-media`) creating `pending` moderation records.
- **External vs. InTech-Managed Flows**: Direct links to official websites for external events with self-reported tracking, plus server-validated simulated checkout (`demo_paid`) for InTech-managed events.
- **Protected Admin Console (`/admin`)**: Real database metrics, approval/rejection workflow with reasons, SSRF-protected URL metadata importer, user management, simulated booking inspection, and audit logs.

## Environment Variables

Copy `.env.example` to `.env` (or configure in AI Studio Secrets / Vercel Environment Variables):

- `VITE_SUPABASE_URL` — Your Supabase Project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Your Supabase publishable/anon key
- `SUPABASE_URL` — Same Supabase Project URL for the Express server
- `SUPABASE_SECRET_KEY` — Your Supabase secret/service-role key (server-side only, never exposed to Vite)

## Database & Storage Setup

1. Open your Supabase project **SQL Editor**.
2. Run `supabase/migrations/001_initial_schema.sql` to create tables, RLS policies, anti-escalation triggers, storage bucket `event-media`, and initial categories.
3. Seed the verified 2026–2027 real technology events catalog:
   ```bash
   npm run seed
   ```
4. Sign up your initial user via the UI (`/auth?mode=signup`), then run `supabase/migrations/002_admin_setup.sql` (with your email) in the Supabase SQL Editor to promote that account to `admin`.

## Running & Testing

```bash
npm run dev      # Start Express API + Vite dev server on port 3000
npm test         # Run automated booking, SSRF, and catalog verification tests
npm run build    # Build production frontend bundle
npm start        # Start production server serving dist/ and /api/*
```

## Vercel Deployment

`vercel.json` is included for client-side SPA routing support. Configure the four environment variables above in Vercel Project Settings before deploying.
