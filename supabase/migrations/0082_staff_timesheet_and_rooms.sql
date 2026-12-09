-- 0082: fixes from the break-it pass (staff escalation).
--
-- 1. Timesheet integrity. An educator could rewrite their own sign-in time
--    (or insert a sign-in for a past date) through the API, padding paid
--    hours and the ratio record. Now, unless you are the Director or 2IC:
--    you can only sign in for today, at the current time, and only sign out
--    once, at the current time. Corrections go through the Director/2IC.
-- 2. Rooms. Any educator could add, rename, resize or delete rooms (which
--    drive ratios and licensed capacity). Setup is now Director/2IC only;
--    educators still see rooms and move children between them.

create or replace function public.guard_staff_attendance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _today date := (now() at time zone 'Australia/Sydney')::date;
begin
  -- Server jobs (no signed-in user) and managers may correct anything.
  if auth.uid() is null or public.has_service_role_any_time(new.owner_user_id, '2ic') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.date <> _today
       or new.signed_in_at is null or abs(extract(epoch from (new.signed_in_at - now()))) > 300
       or new.signed_out_at is not null then
      raise exception 'You can only sign in for today, at the current time. Ask the Director or 2IC to correct times.';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.owner_user_id is distinct from old.owner_user_id
     or new.user_id is distinct from old.user_id
     or new.date is distinct from old.date then
    raise exception 'Sign-in records cannot be moved.';
  end if;
  if new.signed_in_at is distinct from old.signed_in_at then
    -- Re-signing in later the same day (upsert after signing out) is fine; rewriting history is not.
    if not (old.signed_out_at is not null and new.signed_out_at is null and old.date = _today
            and abs(extract(epoch from (new.signed_in_at - now()))) <= 300) then
      raise exception 'You cannot change a sign-in time. Ask the Director or 2IC to correct it.';
    end if;
  end if;
  if new.signed_out_at is distinct from old.signed_out_at then
    if new.signed_out_at is not null and (old.signed_out_at is not null or abs(extract(epoch from (new.signed_out_at - now()))) > 300) then
      raise exception 'You can only sign out at the current time. Ask the Director or 2IC to correct it.';
    end if;
    if new.signed_out_at is null and new.signed_in_at is not distinct from old.signed_in_at then
      raise exception 'You cannot undo a sign-out. Ask the Director or 2IC.';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_staff_attendance() from public, anon, authenticated;

drop trigger if exists guard_staff_attendance on public.staff_attendance;
create trigger guard_staff_attendance
  before insert or update on public.staff_attendance
  for each row execute function public.guard_staff_attendance();

drop policy if exists "Active staff can manage rooms" on public.rooms;
create policy "Active staff can view rooms" on public.rooms
  for select using (public.has_service_role_any_time(owner_user_id, 'staff'));
create policy "2IC+ can add rooms" on public.rooms
  for insert with check (public.has_service_role_any_time(owner_user_id, '2ic'));
create policy "2IC+ can edit rooms" on public.rooms
  for update using (public.has_service_role_any_time(owner_user_id, '2ic'))
  with check (public.has_service_role_any_time(owner_user_id, '2ic'));
create policy "2IC+ can delete rooms" on public.rooms
  for delete using (public.has_service_role_any_time(owner_user_id, '2ic'));

-- 3. Poster photos had no size or type limit (anything, any size, could be
--    stored). Same rules as observation photos now.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/gif']
 where id = 'poster-images';
