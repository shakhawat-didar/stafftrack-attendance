-- StaffTrack: Audit Log Retention & Cleanup RPC

create or replace function public.cleanup_old_audit_logs(
  p_retention_days integer,
  p_actor_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  if p_retention_days < 30 then
    raise exception 'Retention period must be at least 30 days.';
  end if;

  delete from public.audit_logs
  where created_at < (now() - make_interval(days => p_retention_days));

  get diagnostics v_deleted = row_count;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    p_actor_id,
    'audit_logs_cleaned_up',
    'audit_logs',
    p_retention_days::text,
    jsonb_build_object(
      'retention_days', p_retention_days,
      'deleted_count', v_deleted
    )
  );

  return v_deleted;
end;
$$;
