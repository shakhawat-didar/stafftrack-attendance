-- StaffTrack: Auto-Lock Past Months (1 day after month end) & Allow Admin/Super Admin Unlock

create or replace function public.is_attendance_month_locked(p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year integer := extract(year from p_date)::integer;
  v_month integer := extract(month from p_date)::integer;
  v_explicit boolean;
  v_month_end date;
begin
  select is_locked into v_explicit
  from public.attendance_locks
  where year = v_year and month = v_month;

  if found then
    return v_explicit;
  end if;

  v_month_end := (date_trunc('month', p_date)::date + interval '1 month - 1 day')::date;
  return current_date > (v_month_end + interval '1 day')::date;
end;
$$;

-- Update attendance_records RLS policies to use is_attendance_month_locked
drop policy if exists "Admins and super admins can insert attendance when month unlocked" on public.attendance_records;
create policy "Admins and super admins can insert attendance when month unlocked"
  on public.attendance_records for insert
  to authenticated
  with check (
    public.is_admin_or_super()
    and not public.is_attendance_month_locked(attendance_date)
  );

drop policy if exists "Admins and super admins can update attendance when month unlocked" on public.attendance_records;
create policy "Admins and super admins can update attendance when month unlocked"
  on public.attendance_records for update
  to authenticated
  using (
    public.is_admin_or_super()
    and not public.is_attendance_month_locked(attendance_date)
  )
  with check (
    public.is_admin_or_super()
    and not public.is_attendance_month_locked(attendance_date)
  );

-- Allow Admin and Super Admin to lock/unlock attendance months
drop policy if exists "Super admins can manage attendance locks" on public.attendance_locks;
create policy "Admins and super admins can manage attendance locks"
  on public.attendance_locks for all
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());
