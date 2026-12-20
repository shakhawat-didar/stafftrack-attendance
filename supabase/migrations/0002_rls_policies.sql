-- StaffTrack Phase 1: Row Level Security (RLS) & Storage Policies

-- Helper functions evaluated under invoker/definer safely
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
    and is_active = true
  limit 1;
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
  );
$$;

create or replace function public.is_admin_or_super()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('admin', 'super_admin'), false);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'super_admin', false);
$$;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.attendance_records enable row level security;
alter table public.leave_years enable row level security;
alter table public.leave_transactions enable row level security;
alter table public.short_leave_records enable row level security;
alter table public.holidays enable row level security;
alter table public.weekly_off_settings enable row level security;
alter table public.attendance_locks enable row level security;
alter table public.audit_logs enable row level security;
alter table public.app_settings enable row level security;

-- PROFILES
create policy "Active users can view profiles"
  on public.profiles for select
  to authenticated
  using (public.is_active_user());

create policy "Super admins can insert profiles"
  on public.profiles for insert
  to authenticated
  with check (public.is_super_admin());

create policy "Users can update own full_name only; super admins can update any"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_super_admin())
  with check (
    public.is_super_admin()
    or (
      id = auth.uid()
      and role = (select p.role from public.profiles p where p.id = auth.uid())
      and is_active = (select p.is_active from public.profiles p where p.id = auth.uid())
    )
  );

create policy "Super admins can delete non-self profiles"
  on public.profiles for delete
  to authenticated
  using (public.is_super_admin() and id <> auth.uid());

-- EMPLOYEES
create policy "Active users can view employees"
  on public.employees for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can insert employees"
  on public.employees for insert
  to authenticated
  with check (public.is_admin_or_super());

create policy "Admins and super admins can update employees"
  on public.employees for update
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

-- Note: Permanent employee deletion is disallowed by business rule;
-- only super_admin could ever delete if needed, or keep disabled completely.
create policy "No permanent employee deletes via client"
  on public.employees for delete
  to authenticated
  using (false);

-- ATTENDANCE RECORDS
create policy "Active users can view attendance"
  on public.attendance_records for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can insert attendance when month unlocked"
  on public.attendance_records for insert
  to authenticated
  with check (
    public.is_admin_or_super()
    and not exists (
      select 1 from public.attendance_locks l
      where l.year = extract(year from attendance_date)::int
        and l.month = extract(month from attendance_date)::int
        and l.is_locked = true
    )
  );

create policy "Admins and super admins can update attendance when month unlocked"
  on public.attendance_records for update
  to authenticated
  using (
    public.is_admin_or_super()
    and not exists (
      select 1 from public.attendance_locks l
      where l.year = extract(year from attendance_date)::int
        and l.month = extract(month from attendance_date)::int
        and l.is_locked = true
    )
  )
  with check (
    public.is_admin_or_super()
    and not exists (
      select 1 from public.attendance_locks l
      where l.year = extract(year from attendance_date)::int
        and l.month = extract(month from attendance_date)::int
        and l.is_locked = true
    )
  );

-- LEAVE YEARS
create policy "Active users can view leave years"
  on public.leave_years for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can manage leave years"
  on public.leave_years for all
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

-- LEAVE TRANSACTIONS
create policy "Active users can view leave transactions"
  on public.leave_transactions for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can insert leave transactions"
  on public.leave_transactions for insert
  to authenticated
  with check (public.is_admin_or_super());

-- SHORT LEAVE RECORDS
create policy "Active users can view short leave records"
  on public.short_leave_records for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can insert short leave records"
  on public.short_leave_records for insert
  to authenticated
  with check (public.is_admin_or_super());

-- HOLIDAYS
create policy "Active users can view holidays"
  on public.holidays for select
  to authenticated
  using (public.is_active_user());

create policy "Admins and super admins can manage holidays"
  on public.holidays for all
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

-- WEEKLY OFF SETTINGS
create policy "Active users can view weekly off settings"
  on public.weekly_off_settings for select
  to authenticated
  using (public.is_active_user());

create policy "Super admins can manage weekly off settings"
  on public.weekly_off_settings for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ATTENDANCE LOCKS
create policy "Active users can view attendance locks"
  on public.attendance_locks for select
  to authenticated
  using (public.is_active_user());

create policy "Super admins can manage attendance locks"
  on public.attendance_locks for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- AUDIT LOGS (insert by authenticated active users via server actions; read only by super_admin)
create policy "Super admins can view audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.is_super_admin());

create policy "Admins and super admins can insert audit logs"
  on public.audit_logs for insert
  to authenticated
  with check (public.is_admin_or_super());

-- APP SETTINGS
create policy "Active users can view app settings"
  on public.app_settings for select
  to authenticated
  using (public.is_active_user());

create policy "Super admins can manage app settings"
  on public.app_settings for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- STORAGE BUCKET FOR EMPLOYEE AVATARS
insert into storage.buckets (id, name, public)
values ('employee-avatars', 'employee-avatars', true)
on conflict (id) do nothing;

create policy "Public read access for employee avatars"
  on storage.objects for select
  to public
  using (bucket_id = 'employee-avatars');

create policy "Admins and super admins can upload employee avatars"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'employee-avatars' and public.is_admin_or_super());

create policy "Admins and super admins can update employee avatars"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'employee-avatars' and public.is_admin_or_super());

create policy "Admins and super admins can delete employee avatars"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'employee-avatars' and public.is_admin_or_super());
