<div align="center">
  <img src="public/brand-banner.webp" alt="StaffTrack – Track, Manage, Grow" height="72" />
  <h1>StaffTrack – Attendance &amp; Leave Management System</h1>
  <p>
    A lightweight, secure, enterprise-grade web application for managing employee attendance, leaves, holidays, and reports.
  </p>
</div>

---

## Key Features

- **Role-Based Access Control (RBAC) & Supabase RLS**
  - Three roles: **Super Admin**, **Admin**, and **Viewer** (read-only).
  - Enforced across UI, Next.js Server Actions, and PostgreSQL Row Level Security (RLS).
  - **Per-Person Admin Permissions:** Super Admins can individually enable or restrict Admin capabilities from **System Settings**.
- **Staff Management (`/staff`)**
  - Add, edit, search (by Name or Control Number), filter (by Department and Status), and soft-deactivate employees without deleting historical records.
  - Circular profile pictures optimized client-side to **200×200 WebP** and stored in Supabase Storage (`employee-avatars`).
- **Spreadsheet Attendance Calendar (`/attendance`)**
  - Monthly grid with sticky employee column, weekday headers, color-coded statuses (`P`, `A`, `CL`, `SL`, `SH`, `HD`, `WO`, `H`), and bulk updates.
  - **Short Leave Popup:** Recording `SH` prompts for hours (`0.5`–`8h`) and displays **`P` + hours** (e.g., `P 2h`), counting the day as Present.
  - **Holiday Awareness:** Government holidays and configurable weekly off days are highlighted while remaining editable when staff work on holidays.
  - **Automatic Month Lock:** Past months automatically lock **1 full day after month-end** until explicitly unlocked by an Admin or Super Admin.
- **Leave Calculation Engine (`/leave`)**
  - Independent annual allocations: **10 Casual Leave (CL)** and **14 Sick Leave (SL)** days per year.
  - **Short Leave Conversion:** Accumulates hours within the year; every **8 hours deducts 1 CL day** transactionally via PostgreSQL `FOR UPDATE` row locking and idempotency keys.
  - **Insufficient CL Handling:** Still records Short Leave when CL reaches zero, tracks pending deduction obligations, and alerts Admins.
  - **Idempotent January 1 Reset:** Initializes new-year balances while preserving prior-year records.
- **Holiday & Weekly Off Management (`/holidays`)**
  - Manage single holidays or bulk-import official holiday lists via CSV or JSON.
  - Super Admins can configure one or multiple weekly off days (Sunday–Saturday).
- **Dashboard (`/dashboard`)**
  - Real-time KPI cards, department filter, monthly attendance & leave summary charts, upcoming holidays, recent updates, and staff-wise overview.
- **Date-Wise Monthly & Yearly Reports (`/reports`)**
  - **Monthly Report:** Full day-by-day (`01`–`31`) register with monthly totals and flexible **PDF / Excel** export (`Date-Wise + Summary`, `Date-Wise Only`, or `Summary Only`).
  - **Yearly Report:** 12-month breakdown and annual leave reconciliation with PDF / Excel export.
- **Audit Logs, User Management & System Settings (`/audit-logs`, `/users`, `/settings`)**
  - Immutable audit trail with configurable **Audit Log Retention & Cleanup** (`30` / `90` / `180` / `365` days).
  - User invitation, role switching, and account activation/deactivation.
- **Bilingual Built-In User Guide (`/about`)**
  - Interactive **English / বাংলা** software guide with screenshots.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Backend & Database:** Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Supabase Storage, Row Level Security (RLS)
- **Exports:** `jspdf`, `jspdf-autotable`, `xlsx`
- **Deployment:** Vercel

---

## Getting Started (Local Development)

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd STAFFTRACK
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase project details:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or commit `.env.local`.

### 3. Run Database Migrations
Execute the SQL files in `supabase/migrations/` in exact order inside your **Supabase Dashboard → SQL Editor**:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_seed_defaults.sql`
4. `supabase/migrations/0004_leave_engine_rpc.sql`
5. `supabase/migrations/0005_auto_month_lock.sql`
6. `supabase/migrations/0006_audit_log_retention.sql`

### 4. Bootstrap Initial Super Admin
1. Create your first user in **Supabase Dashboard → Authentication → Users**.
2. Promote them in the SQL Editor:
   ```sql
   select public.promote_initial_super_admin('your-email@company.com');
   ```

### 5. Start the App
```bash
npm run dev
```
Open `http://localhost:3000/login` in your browser.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Run the production server |
| `npm test` | Run all unit tests (`node --test tests/*.test.ts`) |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel environment setup, production checklist, and PostgreSQL backup instructions.

---

## Developer

Developed by **Shakhawat Hossain**.
