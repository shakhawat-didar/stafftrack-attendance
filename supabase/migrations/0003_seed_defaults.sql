-- StaffTrack Phase 1: Default Configuration & Initial Super Admin Helper

-- Default weekly off settings (Friday = 5 is Weekly Off by default in Bangladesh)
insert into public.weekly_off_settings (day_of_week, is_weekly_off)
values
  (0, false), -- Sunday
  (1, false), -- Monday
  (2, false), -- Tuesday
  (3, false), -- Wednesday
  (4, false), -- Thursday
  (5, true),  -- Friday
  (6, false)  -- Saturday
on conflict (day_of_week) do nothing;

-- Default application settings
insert into public.app_settings (key, value, description)
values
  ('annual_cl_allocation', '10', 'Default annual Casual Leave allocation in days'),
  ('annual_sl_allocation', '14', 'Default annual Sick Leave allocation in days'),
  ('short_leave_hours_per_cl', '8', 'Accumulated Short Leave hours required to deduct 1 CL day'),
  ('organization_name', '"StaffTrack Organization"', 'Organization display name'),
  ('admin_can_manage_holidays', 'true', 'Whether Admin role can add/edit/remove holidays')
on conflict (key) do nothing;

-- Safe helper for initial Super Admin bootstrap (run manually in Supabase SQL Editor)
-- Usage: select public.promote_initial_super_admin('admin@yourcompany.com');
create or replace function public.promote_initial_super_admin(target_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_super_count integer;
  updated_count integer;
begin
  select count(*) into existing_super_count
  from public.profiles
  where role = 'super_admin';

  if existing_super_count > 0 then
    return 'A super_admin already exists. Use Super Admin UI or direct admin SQL to manage roles.';
  end if;

  update public.profiles
  set role = 'super_admin',
      is_active = true
  where lower(email) = lower(target_email);

  get diagnostics updated_count = row_count;
  if updated_count = 0 then
    return 'No profile found for email: ' || target_email || '. Create the user in Supabase Auth first.';
  end if;

  return 'Promoted ' || target_email || ' to super_admin.';
end;
$$;
