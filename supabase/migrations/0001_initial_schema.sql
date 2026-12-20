-- StaffTrack Phase 1: Initial Normalized PostgreSQL Schema
-- Extensions
create extension if not exists "pgcrypto";

-- Custom Types
do $$ begin
  create type public.user_role as enum ('super_admin', 'admin', 'viewer');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.employment_status as enum ('active', 'inactive');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.attendance_status as enum ('P', 'A', 'CL', 'SL', 'SH', 'HD', 'WO', 'H');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.leave_type as enum ('CL', 'SL');
exception
  when duplicate_object then null;
end $$;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role public.user_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_is_active on public.profiles(is_active);

-- 2. employees
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  control_number text not null unique,
  full_name text not null,
  avatar_url text,
  department text not null,
  designation text not null,
  joining_date date not null,
  status public.employment_status not null default 'active',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_employees_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

create index if not exists idx_employees_status on public.employees(status);
create index if not exists idx_employees_department on public.employees(department);
create index if not exists idx_employees_full_name on public.employees(full_name);

-- 3. attendance_records (one primary status per employee per date)
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete restrict,
  attendance_date date not null,
  status public.attendance_status not null,
  notes text,
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_attendance_employee_date unique (employee_id, attendance_date)
);

create trigger trg_attendance_records_updated_at
  before update on public.attendance_records
  for each row execute function public.set_updated_at();

create index if not exists idx_attendance_date on public.attendance_records(attendance_date);
create index if not exists idx_attendance_employee_date on public.attendance_records(employee_id, attendance_date);

-- 4. leave_years (year-specific leave accounting per employee)
create table if not exists public.leave_years (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete restrict,
  year integer not null check (year >= 2000 and year <= 2100),
  cl_allocated numeric(6,2) not null default 10.00,
  cl_used numeric(6,2) not null default 0.00,
  sl_allocated numeric(6,2) not null default 14.00,
  sl_used numeric(6,2) not null default 0.00,
  short_leave_hours numeric(6,2) not null default 0.00,
  short_leave_cl_deducted numeric(6,2) not null default 0.00,
  pending_cl_deduction numeric(6,2) not null default 0.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_leave_years_employee_year unique (employee_id, year)
);

create trigger trg_leave_years_updated_at
  before update on public.leave_years
  for each row execute function public.set_updated_at();

create index if not exists idx_leave_years_year on public.leave_years(year);

-- 5. leave_transactions (auditable ledger of every CL/SL credit/debit)
create table if not exists public.leave_transactions (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete restrict,
  year integer not null check (year >= 2000 and year <= 2100),
  leave_type public.leave_type not null,
  delta numeric(6,2) not null,
  reason text not null,
  reference_date date,
  source_type text not null default 'manual',
  source_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_leave_tx_employee_year on public.leave_transactions(employee_id, year);
create index if not exists idx_leave_tx_source on public.leave_transactions(source_type, source_id);

-- 6. short_leave_records (hours recorded with idempotency key support)
create table if not exists public.short_leave_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete restrict,
  leave_date date not null,
  year integer not null check (year >= 2000 and year <= 2100),
  hours numeric(5,2) not null check (hours > 0 and hours <= 8),
  reason text,
  idempotency_key text unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_short_leave_employee_year on public.short_leave_records(employee_id, year);

-- 7. holidays (Bangladesh government & organizational holidays)
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  holiday_date date not null unique,
  year integer not null check (year >= 2000 and year <= 2100),
  name text not null,
  holiday_type text not null default 'government',
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_holidays_updated_at
  before update on public.holidays
  for each row execute function public.set_updated_at();

create index if not exists idx_holidays_year on public.holidays(year);

-- 8. weekly_off_settings (0 = Sunday ... 5 = Friday, 6 = Saturday)
create table if not exists public.weekly_off_settings (
  day_of_week smallint primary key check (day_of_week >= 0 and day_of_week <= 6),
  is_weekly_off boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 9. attendance_locks (month-level lock controlled by Super Admin)
create table if not exists public.attendance_locks (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year >= 2000 and year <= 2100),
  month smallint not null check (month >= 1 and month <= 12),
  is_locked boolean not null default true,
  locked_by uuid references public.profiles(id) on delete set null,
  locked_at timestamptz not null default now(),
  unlocked_by uuid references public.profiles(id) on delete set null,
  unlocked_at timestamptz,
  constraint uq_attendance_lock_year_month unique (year, month)
);

-- 10. audit_logs (immutable activity trail)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);

-- 11. app_settings (key-value system configuration)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Auto-create profile when a new Supabase Auth user is created.
-- Role defaults to 'viewer' unless explicitly invited with metadata role,
-- and the very first user in an empty profiles table can be promoted via bootstrap.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role public.user_role := 'viewer';
begin
  if (new.raw_app_meta_data ->> 'role') in ('super_admin', 'admin', 'viewer') then
    requested_role := (new.raw_app_meta_data ->> 'role')::public.user_role;
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    requested_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
