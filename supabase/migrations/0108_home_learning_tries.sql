-- 0108: "We tried it!" Families tell the centre they tried a SparkPlay at
-- Home idea, with a short note and optionally one photo. The educator who
-- sent the idea gets a staff notification, can mark it seen and write a short
-- reply, and the family is told about the reply. This is the evidence of
-- learning carried on at home (NQS Quality Area 6, EYLF partnerships).
--
-- Photos sit in a private bucket with NO storage policies: the app uploads
-- and signs them with the service key only after the row-level rules below
-- have proved who is asking (linked parent, or the centre's staff). The
-- upload path must begin with the centre's folder, checked here too.

create table if not exists public.home_learning_tries (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.home_learning_ideas(id) on delete cascade,
  owner_user_id uuid not null,
  child_id uuid not null references public.children(id) on delete cascade,
  created_by uuid not null default auth.uid(),
  note text not null default '' check (char_length(note) <= 1000),
  photo_path text check (photo_path is null or char_length(photo_path) <= 300),
  staff_seen_at timestamptz,
  staff_seen_by uuid,
  staff_reply text check (staff_reply is null or char_length(staff_reply) <= 500),
  staff_reply_at timestamptz,
  created_at timestamptz not null default now(),
  constraint home_learning_tries_has_content check (char_length(trim(note)) > 0 or photo_path is not null)
);
create index if not exists home_learning_tries_idea_idx on public.home_learning_tries (idea_id, created_at desc);
create index if not exists home_learning_tries_owner_idx on public.home_learning_tries (owner_user_id, created_at desc);
create index if not exists home_learning_tries_child_idx on public.home_learning_tries (child_id, created_at desc);
alter table public.home_learning_tries enable row level security;
revoke all on public.home_learning_tries from anon;

create policy "Two-step login completed" on public.home_learning_tries as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Families: see everything for their own child, add a post for an idea that
-- was sent to them, and remove their own posts.
create policy "Families see their child's tries" on public.home_learning_tries
  for select to authenticated using (public.is_linked_parent(child_id));
create policy "Families add a try for a sent idea" on public.home_learning_tries
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.home_learning_ideas i
      where i.id = home_learning_tries.idea_id and i.status = 'sent' and public.is_linked_parent(i.child_id)
    )
  );
create policy "Families remove their own tries" on public.home_learning_tries
  for delete to authenticated using (created_by = (select auth.uid()));

-- Staff: the centre's staff (on shift, like other child records) see them and
-- may mark them seen / reply. The trigger stops anything else changing.
create policy "Staff see their centre's tries" on public.home_learning_tries
  for select to authenticated using (owner_user_id in (select public.service_owner_ids('staff')));
create policy "Staff mark seen and reply" on public.home_learning_tries
  for update to authenticated
  using (owner_user_id in (select public.service_owner_ids('staff')))
  with check (owner_user_id in (select public.service_owner_ids('staff')));

create or replace function private.stamp_home_learning_try()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _idea record;
  _settings record;
begin
  if tg_op = 'INSERT' then
    select i.owner_user_id, i.child_id, i.title, i.sent_by, i.status into _idea
    from public.home_learning_ideas i where i.id = new.idea_id;
    if not found or _idea.status <> 'sent' then
      raise exception 'That play idea is not available.' using errcode = 'P0001';
    end if;
    select enabled, photos_allowed into _settings
    from public.sparkplay_learning_settings where owner_user_id = _idea.owner_user_id;
    if found and not _settings.enabled then
      raise exception 'Your centre has paused SparkPlay at Home.' using errcode = 'P0001';
    end if;
    if new.photo_path is not null then
      if found and not _settings.photos_allowed then
        raise exception 'Your centre is not taking photos for SparkPlay at Home.' using errcode = 'P0001';
      end if;
      if new.photo_path not like _idea.owner_user_id::text || '/%' or new.photo_path like '%..%' then
        raise exception 'Photo is in the wrong place.' using errcode = 'P0001';
      end if;
    end if;
    if (select count(*) from public.home_learning_tries t where t.idea_id = new.idea_id) >= 10 then
      raise exception 'This idea already has 10 posts. Remove one to add another.' using errcode = 'P0001';
    end if;
    new.owner_user_id := _idea.owner_user_id;
    new.child_id := _idea.child_id;
    new.created_by := auth.uid();
    new.note := trim(new.note);
    new.created_at := now();
    new.staff_seen_at := null; new.staff_seen_by := null;
    new.staff_reply := null; new.staff_reply_at := null;
    return new;
  end if;

  -- UPDATE: only the staff fields may change.
  if (new.idea_id, new.owner_user_id, new.child_id, new.created_by, new.note, new.photo_path, new.created_at)
     is distinct from (old.idea_id, old.owner_user_id, old.child_id, old.created_by, old.note, old.photo_path, old.created_at) then
    raise exception 'Only the centre''s reply can change.' using errcode = 'P0001';
  end if;
  new.staff_reply := nullif(trim(coalesce(new.staff_reply, '')), '');
  if new.staff_seen_at is not null and old.staff_seen_at is null then
    new.staff_seen_at := now();
    new.staff_seen_by := auth.uid();
  end if;
  if new.staff_reply is distinct from old.staff_reply then
    new.staff_reply_at := case when new.staff_reply is null then null else now() end;
    new.staff_seen_at := coalesce(new.staff_seen_at, now());
    new.staff_seen_by := coalesce(new.staff_seen_by, auth.uid());
  end if;
  return new;
end $$;
revoke execute on function private.stamp_home_learning_try() from public, anon, authenticated;
drop trigger if exists stamp_home_learning_try on public.home_learning_tries;
create trigger stamp_home_learning_try before insert or update on public.home_learning_tries
  for each row execute function private.stamp_home_learning_try();

-- Tell the educator who sent the idea (or the Director if they've left).
create or replace function private.notify_home_learning_try()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _idea record;
  _recipient uuid;
  _child_name text;
begin
  select i.title, i.sent_by into _idea from public.home_learning_ideas i where i.id = new.idea_id;
  select c.first_name into _child_name from public.children c where c.id = new.child_id;
  select sm.user_id into _recipient
  from public.staff_memberships sm join public.services s on s.id = sm.service_id
  where s.director_user_id = new.owner_user_id and sm.user_id = _idea.sent_by and sm.status = 'active'
  limit 1;
  _recipient := coalesce(_recipient, new.owner_user_id);
  insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
  values (
    new.owner_user_id, _recipient, 'home_learning_tried',
    left(coalesce(_child_name, 'A child') || '''s family tried a play idea', 300),
    left(coalesce(_idea.title, ''), 300),
    '/home-learning/' || new.idea_id || '#from-home'
  );
  return new;
end $$;
revoke execute on function private.notify_home_learning_try() from public, anon, authenticated;
drop trigger if exists notify_home_learning_try on public.home_learning_tries;
create trigger notify_home_learning_try after insert on public.home_learning_tries
  for each row execute function private.notify_home_learning_try();

alter table public.staff_notifications drop constraint if exists staff_notifications_type_check;
alter table public.staff_notifications add constraint staff_notifications_type_check
  check (type in ('material_order_alert', 'birthday_reminder', 'immunisation_overdue', 'broadcast_message',
                  'discussion_raised', 'discussion_decided', 'home_learning_tried'));

alter table public.parent_notifications drop constraint if exists parent_notifications_type_check;
alter table public.parent_notifications add constraint parent_notifications_type_check
  check (type in (
    'observation_shared', 'new_message', 'permission_slip', 'wall_post_approved',
    'absence_acknowledged', 'broadcast_message', 'incident_update', 'daily_summary',
    'enrolment_update_reviewed', 'home_learning_idea', 'home_learning_reply'
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('home-learning-photos', 'home-learning-photos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
