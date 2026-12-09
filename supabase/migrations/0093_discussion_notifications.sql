-- 0093: tell the team when something is raised for discussion (and the
-- person who raised it when it's decided), and let every staff member dismiss
-- their own dashboard notifications.
--
-- Bug found 2026-12-10: only the Director/2IC could mark a staff notification
-- read, so Staff pressed "Dismiss" on the dashboard and nothing happened.

alter table public.staff_notifications drop constraint if exists staff_notifications_type_check;
alter table public.staff_notifications add constraint staff_notifications_type_check
  check (type in ('material_order_alert', 'birthday_reminder', 'immunisation_overdue', 'broadcast_message',
                  'discussion_raised', 'discussion_decided'));

drop policy if exists "Director/2IC can mark own notifications read" on public.staff_notifications;
drop policy if exists "Recipients can mark own notifications read" on public.staff_notifications;
create policy "Recipients can mark own notifications read" on public.staff_notifications
  for update to authenticated
  using (recipient_user_id = (select auth.uid())
         and owner_user_id in (select public.service_owner_ids_any_time('staff')))
  with check (recipient_user_id = (select auth.uid()));

-- Only read_at may change (a recipient can't rewrite what they were told).
create or replace function public.guard_staff_notification_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.owner_user_id <> old.owner_user_id or new.recipient_user_id <> old.recipient_user_id
     or new.type <> old.type or new.title <> old.title or new.body is distinct from old.body
     or new.href is distinct from old.href or new.created_at <> old.created_at then
    raise exception 'Notifications can only be marked as read.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.guard_staff_notification_update() from public, anon, authenticated;
drop trigger if exists guard_staff_notification_update on public.staff_notifications;
create trigger guard_staff_notification_update before update on public.staff_notifications
  for each row execute function public.guard_staff_notification_update();

-- Everyone active at the centre except the person who raised it. Callable only
-- by the person who raised it, once, within 10 minutes of raising it.
create or replace function public.notify_team_of_proposal(_proposal_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  p public.change_proposals;
  n int;
begin
  select * into p from public.change_proposals where id = _proposal_id;
  if p.id is null or p.created_by <> auth.uid() or p.created_at < now() - interval '10 minutes' then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if exists (select 1 from public.staff_notifications
             where type = 'discussion_raised' and href = '/discussions/' || p.id) then
    return 0;
  end if;
  insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
  select distinct p.owner_user_id, u.user_id, 'discussion_raised',
         left('For discussion: ' || p.title, 300),
         'Raised by ' || coalesce((select display_name from public.profiles where id = p.created_by), 'a team member')
           || '. Add your view before the Director or 2IC decides.',
         '/discussions/' || p.id
  from (
    select sm.user_id from public.staff_memberships sm
    join public.services s on s.id = sm.service_id
    where s.director_user_id = p.owner_user_id and sm.status = 'active'
    union select p.owner_user_id
  ) u
  where u.user_id <> p.created_by;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.notify_team_of_proposal(uuid) from public, anon;
grant execute on function public.notify_team_of_proposal(uuid) to authenticated;

-- Tell the person who raised it what was decided. Only the person who made
-- the decision can call it, once.
create or replace function public.notify_proposal_decided(_proposal_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  p public.change_proposals;
begin
  select * into p from public.change_proposals where id = _proposal_id;
  if p.id is null or p.decided_by is distinct from auth.uid() or p.status not in ('accepted', 'declined') then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p.created_by = p.decided_by or exists (select 1 from public.staff_notifications
             where type = 'discussion_decided' and href = '/discussions/' || p.id) then
    return 0;
  end if;
  insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
  values (p.owner_user_id, p.created_by, 'discussion_decided',
          left(initcap(p.status) || ': ' || p.title, 300),
          coalesce(p.decision_note, null),
          '/discussions/' || p.id);
  return 1;
end $$;
revoke execute on function public.notify_proposal_decided(uuid) from public, anon;
grant execute on function public.notify_proposal_decided(uuid) to authenticated;
