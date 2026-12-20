-- StaffTrack Phase 4: Transactional Leave & Short Leave Engine RPCs

-- 1. Idempotent year initialization for a single employee
create or replace function public.ensure_leave_year(
  p_employee_id uuid,
  p_year integer
)
returns public.leave_years
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.leave_years;
begin
  insert into public.leave_years (
    employee_id,
    year,
    cl_allocated,
    cl_used,
    sl_allocated,
    sl_used,
    short_leave_hours,
    short_leave_cl_deducted,
    pending_cl_deduction
  )
  values (p_employee_id, p_year, 10.00, 0.00, 14.00, 0.00, 0.00, 0.00, 0.00)
  on conflict (employee_id, year) do nothing;

  select * into v_row
  from public.leave_years
  where employee_id = p_employee_id
    and year = p_year;

  return v_row;
end;
$$;

-- 2. Transactional Short Leave recording with 8-hour -> 1 CL conversion
--    Locks the employee's leave_years row FOR UPDATE to prevent concurrent double-deductions.
create or replace function public.record_short_leave_tx(
  p_employee_id uuid,
  p_leave_date date,
  p_hours numeric,
  p_reason text,
  p_idempotency_key text,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year integer := extract(year from p_leave_date)::integer;
  v_ly public.leave_years;
  v_existing_id uuid;
  v_short_id uuid;
  v_total_hours numeric(6,2);
  v_new_cl_deductions integer;
  v_remaining_hours numeric(6,2);
  v_cl_balance_before numeric(6,2);
  v_shortfall numeric(6,2) := 0.00;
begin
  if p_hours <= 0 or p_hours > 8 then
    raise exception 'Short leave hours must be between 0.5 and 8.';
  end if;

  -- Idempotency guard
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select id into v_existing_id
    from public.short_leave_records
    where idempotency_key = p_idempotency_key;

    if v_existing_id is not null then
      select * into v_ly
      from public.leave_years
      where employee_id = p_employee_id and year = v_year;

      return jsonb_build_object(
        'duplicate', true,
        'short_leave_id', v_existing_id,
        'cl_deducted_now', 0,
        'remaining_hours', coalesce(v_ly.short_leave_hours, 0),
        'cl_balance', coalesce(v_ly.cl_allocated - v_ly.cl_used, 10),
        'insufficient_cl_warning', coalesce(v_ly.pending_cl_deduction > 0, false)
      );
    end if;
  end if;

  perform public.ensure_leave_year(p_employee_id, v_year);

  -- Lock leave_years row for this employee & year
  select * into v_ly
  from public.leave_years
  where employee_id = p_employee_id and year = v_year
  for update;

  insert into public.short_leave_records (
    employee_id, leave_date, year, hours, reason, idempotency_key, created_by
  )
  values (
    p_employee_id, p_leave_date, v_year, p_hours, p_reason, nullif(trim(p_idempotency_key), ''), p_actor_id
  )
  returning id into v_short_id;

  v_total_hours := v_ly.short_leave_hours + p_hours;
  v_new_cl_deductions := floor(v_total_hours / 8.0)::integer;
  v_remaining_hours := v_total_hours - (v_new_cl_deductions * 8.0);
  v_cl_balance_before := v_ly.cl_allocated - v_ly.cl_used;

  if v_new_cl_deductions > 0 then
    if v_cl_balance_before < v_new_cl_deductions then
      v_shortfall := v_new_cl_deductions - greatest(v_cl_balance_before, 0);
    end if;

    insert into public.leave_transactions (
      employee_id, year, leave_type, delta, reason, reference_date, source_type, source_id, created_by
    )
    values (
      p_employee_id,
      v_year,
      'CL',
      -v_new_cl_deductions,
      coalesce(nullif(trim(p_reason), ''), 'Short leave 8-hour conversion'),
      p_leave_date,
      'short_leave_conversion',
      v_short_id,
      p_actor_id
    );
  end if;

  update public.leave_years
  set
    short_leave_hours = v_remaining_hours,
    cl_used = cl_used + v_new_cl_deductions,
    short_leave_cl_deducted = short_leave_cl_deducted + v_new_cl_deductions,
    pending_cl_deduction = pending_cl_deduction + v_shortfall
  where id = v_ly.id
  returning * into v_ly;

  return jsonb_build_object(
    'duplicate', false,
    'short_leave_id', v_short_id,
    'cl_deducted_now', v_new_cl_deductions,
    'remaining_hours', v_ly.short_leave_hours,
    'cl_balance', v_ly.cl_allocated - v_ly.cl_used,
    'insufficient_cl_warning', (v_ly.cl_allocated - v_ly.cl_used) < 0 or v_ly.pending_cl_deduction > 0
  );
end;
$$;

-- 3. Transactional CL / SL direct deduction
create or replace function public.record_leave_usage_tx(
  p_employee_id uuid,
  p_year integer,
  p_leave_type public.leave_type,
  p_days numeric,
  p_reason text,
  p_reference_date date,
  p_actor_id uuid
)
returns public.leave_years
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ly public.leave_years;
  v_tx_id uuid;
begin
  if p_days <= 0 then
    raise exception 'Leave days must be positive.';
  end if;

  perform public.ensure_leave_year(p_employee_id, p_year);

  select * into v_ly
  from public.leave_years
  where employee_id = p_employee_id and year = p_year
  for update;

  if p_leave_type = 'CL' then
    update public.leave_years
    set cl_used = cl_used + p_days
    where id = v_ly.id
    returning * into v_ly;
  else
    update public.leave_years
    set sl_used = sl_used + p_days
    where id = v_ly.id
    returning * into v_ly;
  end if;

  insert into public.leave_transactions (
    employee_id, year, leave_type, delta, reason, reference_date, source_type, created_by
  )
  values (
    p_employee_id,
    p_year,
    p_leave_type,
    -p_days,
    coalesce(nullif(trim(p_reason), ''), p_leave_type::text || ' usage'),
    p_reference_date,
    'manual',
    p_actor_id
  )
  returning id into v_tx_id;

  return v_ly;
end;
$$;

-- 4. Idempotent Annual Leave Reset (January 1)
--    Creates year-specific leave_years rows for all active employees without modifying previous years.
create or replace function public.run_annual_leave_reset_tx(
  p_target_year integer,
  p_actor_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer;
begin
  insert into public.leave_years (
    employee_id,
    year,
    cl_allocated,
    cl_used,
    sl_allocated,
    sl_used,
    short_leave_hours,
    short_leave_cl_deducted,
    pending_cl_deduction
  )
  select
    e.id,
    p_target_year,
    10.00,
    0.00,
    14.00,
    0.00,
    0.00,
    0.00,
    0.00
  from public.employees e
  where e.status = 'active'
  on conflict (employee_id, year) do nothing;

  get diagnostics v_inserted = row_count;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata
  )
  values (
    p_actor_id,
    'annual_leave_reset_executed',
    'leave_years',
    p_target_year::text,
    jsonb_build_object('target_year', p_target_year, 'initialized_count', v_inserted)
  );

  return v_inserted;
end;
$$;
