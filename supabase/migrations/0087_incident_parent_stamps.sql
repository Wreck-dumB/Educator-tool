-- 0087: any educator on shift can record that a family was told about, or
-- acknowledged, a child incident report, whoever wrote the report.
--
-- Found on production by the 2026-12-09 form test: the UPDATE policy is
-- "author or 2IC+", so when Staff recorded a parent's acknowledgement at
-- pick-up on a colleague's report, nothing saved. Widening the UPDATE policy
-- would let staff rewrite colleagues' reports (Reg 87 records), so these two
-- functions can ONLY stamp the parent-notified / parent-acknowledged fields,
-- and only once.

create or replace function public.record_incident_parent_notified(_report_id uuid, _method text)
returns void language plpgsql security definer set search_path = public as $$
declare _owner uuid;
begin
  if auth.uid() is null then raise exception 'Please log in again.' using errcode = 'P0001'; end if;
  select owner_user_id into _owner from public.child_incident_reports where id = _report_id;
  if _owner is null or not public.has_service_role(_owner, 'staff') then
    raise exception 'This incident report could not be found, or you are not signed in for your shift.' using errcode = 'P0001';
  end if;
  update public.child_incident_reports
     set parent_notified_at = coalesce(parent_notified_at, now()),
         parent_notification_method = coalesce(parent_notification_method, left(_method, 50))
   where id = _report_id;
end $$;

create or replace function public.record_incident_parent_ack(_report_id uuid, _name text, _method text)
returns void language plpgsql security definer set search_path = public as $$
declare _owner uuid; _done timestamptz;
begin
  if auth.uid() is null then raise exception 'Please log in again.' using errcode = 'P0001'; end if;
  if coalesce(btrim(_name), '') = '' then raise exception 'Enter the name of the parent who acknowledged it.' using errcode = 'P0001'; end if;
  select owner_user_id, parent_acknowledged_at into _owner, _done from public.child_incident_reports where id = _report_id;
  if _owner is null or not public.has_service_role(_owner, 'staff') then
    raise exception 'This incident report could not be found, or you are not signed in for your shift.' using errcode = 'P0001';
  end if;
  if _done is not null then
    raise exception 'A parent acknowledgement is already recorded on this report.' using errcode = 'P0001';
  end if;
  update public.child_incident_reports
     set parent_acknowledged_at = now(),
         parent_acknowledged_by_name = left(btrim(_name), 200),
         parent_acknowledgement_method = left(_method, 50)
   where id = _report_id;
end $$;

revoke execute on function public.record_incident_parent_notified(uuid, text) from public, anon;
revoke execute on function public.record_incident_parent_ack(uuid, text, text) from public, anon;
grant execute on function public.record_incident_parent_notified(uuid, text) to authenticated;
grant execute on function public.record_incident_parent_ack(uuid, text, text) to authenticated;
