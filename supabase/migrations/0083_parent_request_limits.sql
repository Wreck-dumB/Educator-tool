-- 0083: fixes from the break-it pass (parent requests).
--
-- * Reasons and notes had no length limit (a 50,000-character "reason" was
--   accepted and lands in the staff inbox). Capped at 1,000 characters.
-- * The same casual day could be requested over and over, each one a new
--   item for staff. A repeat for the same child and date now updates the
--   existing pending request instead.
-- * "Today" was the database's UTC date, so before 11am in Sydney a parent
--   could request a casual day for yesterday. Uses the Sydney date now.

create or replace function public.submit_absence_notification(_child_id uuid, _absence_date date, _reason text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _link record;
  _notification_id uuid;
  _today date := (now() at time zone 'Australia/Sydney')::date;
begin
  select * into _link from public.parent_child_links where child_id = _child_id and parent_user_id = auth.uid();
  if not found then
    raise exception 'Not authorised — you are not linked to this child';
  end if;
  if _absence_date < _today - 1 then
    raise exception 'Cannot submit absence notifications for dates more than 1 day in the past';
  end if;
  if _absence_date > _today + 14 then
    raise exception 'Cannot submit absence notifications more than 14 days in advance';
  end if;
  if length(coalesce(_reason, '')) > 1000 then
    raise exception 'Please keep the reason under 1,000 characters';
  end if;

  insert into public.parent_absence_notifications (parent_user_id, child_id, educator_user_id, absence_date, reason)
  values (auth.uid(), _child_id, _link.educator_user_id, _absence_date, _reason)
  on conflict (child_id, absence_date) do update
    set reason = excluded.reason, acknowledged_at = null, acknowledged_by = null
  returning id into _notification_id;
  return _notification_id;
end;
$$;

create or replace function public.submit_casual_day_request(_child_id uuid, _requested_date date, _session_type text default 'full_day', _notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _link record;
  _request_id uuid;
  _today date := (now() at time zone 'Australia/Sydney')::date;
begin
  select * into _link from public.parent_child_links where child_id = _child_id and parent_user_id = auth.uid();
  if not found then
    raise exception 'Not authorised — you are not linked to this child';
  end if;
  if _requested_date < _today then
    raise exception 'Cannot request a casual day in the past';
  end if;
  if _requested_date > _today + 90 then
    raise exception 'Cannot request casual days more than 90 days in advance';
  end if;
  if length(coalesce(_notes, '')) > 1000 then
    raise exception 'Please keep notes under 1,000 characters';
  end if;

  -- One open request per child per day: a repeat updates it.
  update public.casual_day_requests
     set session_type = _session_type, notes = _notes
   where child_id = _child_id and requested_date = _requested_date and status = 'pending'
  returning id into _request_id;
  if _request_id is not null then
    return _request_id;
  end if;

  insert into public.casual_day_requests (parent_user_id, child_id, educator_user_id, requested_date, session_type, notes)
  values (auth.uid(), _child_id, _link.educator_user_id, _requested_date, _session_type, _notes)
  returning id into _request_id;
  return _request_id;
end;
$$;

revoke execute on function public.submit_absence_notification(uuid, date, text) from public, anon;
revoke execute on function public.submit_casual_day_request(uuid, date, text, text) from public, anon;
grant execute on function public.submit_absence_notification(uuid, date, text) to authenticated;
grant execute on function public.submit_casual_day_request(uuid, date, text, text) to authenticated;
