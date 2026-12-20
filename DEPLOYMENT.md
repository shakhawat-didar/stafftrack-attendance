# StaffTrack – Production Deployment & Operations Guide

## 1. Prerequisites
- A **Supabase** project (PostgreSQL + Auth + Storage)
- A **GitHub** repository connected to **Vercel**

## 2. Supabase Database Setup
Run the SQL migrations in `supabase/migrations/` in exact order using the Supabase SQL Editor or Supabase CLI:

1. `supabase/migrations/0001_initial_schema.sql` — Normalized tables, constraints, indexes, and `handle_new_user()` trigger.
2. `supabase/migrations/0002_rls_policies.sql` — Row Level Security (RLS) policies and `employee-avatars` storage bucket.
3. `supabase/migrations/0003_seed_defaults.sql` — Default weekly off (`Friday`), default leave settings (`CL = 10`, `SL = 14`, `Short Leave = 8h`), and `promote_initial_super_admin`.
4. `supabase/migrations/0004_leave_engine_rpc.sql` — Transactional RPCs for Short Leave conversion, CL/SL usage, and idempotent January 1 annual reset.

## 3. Initial Super Admin Bootstrap
1. In **Supabase Dashboard → Authentication → Users**, create your first user with email & password.
2. Open **Supabase SQL Editor** and run:
   ```sql
   select public.promote_initial_super_admin('your-super-admin@company.com');
   ```
   This function is idempotent and will only promote the first Super Admin when none exist.

## 4. Environment Variables (Local & Vercel)
Set the following environment variables in `.env.local` (local) and **Vercel Project Settings → Environment Variables** (production):

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase `anon` public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase `service_role` secret (**server-only**, NEVER prefix with `NEXT_PUBLIC_` or expose to the browser)
- `NEXT_PUBLIC_APP_URL` — Production URL (e.g. `https://stafftrack.vercel.app`)

## 5. Vercel Deployment
1. Push the repository to GitHub.
2. Import the repository in Vercel (Framework Preset: **Next.js**).
3. Configure the environment variables above.
4. Deploy. Vercel runs `npm run build` automatically.

## 6. Database Backup Strategy
- **Automated Backups:** Enable Supabase daily backups / Point-in-Time Recovery (PITR) on your production Supabase plan.
- **Manual Off-site Snapshot:** Periodically run `pg_dump` using your Supabase direct PostgreSQL connection string:
  ```bash
  pg_dump "$SUPABASE_DB_URL" --format=custom --file=stafftrack-backup-$(date +%F).dump
  ```
- **Report Archives:** Export Monthly and Yearly PDF/Excel reports from `/reports`.
