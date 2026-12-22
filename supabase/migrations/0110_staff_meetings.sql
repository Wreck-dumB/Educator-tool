-- 0110: Staff meetings. The app drafts each agenda from what has happened
-- since the last meeting (open actions, QIP goals, incidents, family and
-- staff input, complaints, compliance due, drills, team discussions); the
-- Director/2IC types the minutes straight into it; actions carry forward
-- until done.
--
--   staff_meetings          one meeting (planned -> held)
--   meeting_agenda_items    its agenda, with the minutes for each item
--   meeting_actions         who does what by when; open ones roll forward
--   meeting_suggestions     input for the next meeting: from staff, or
--                           feedback from families (compliment/idea/concern)
--
-- All staff read meetings and minutes; the Director/2IC run them. Family
-- feedback is seen only by its author and the Director/2IC.

-- =========================================
-- Meetings
-- =========================================
create table if not exists public.staff_meetings (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  title text not null default 'Staff meeting' check (char_length(title) between 1 and 150),
  meeting_date date not null,
  start_time time,
  location text check (location is null or char_length(location) <= 150),
  status text not null default 'planned' check (status in ('planned', 'held')),
  covers_from date not null,
  attendee_ids uuid[] not null default '{}',
  apologies text check (apologies is null or char_length(apologies) <= 1000),
  general_notes text check (general_notes is null or char_length(general_notes) <= 5000),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finalised_at timestamptz,
  finalised_by uuid
);
create index if not exists staff_meetings_owner_idx on public.staff_meetings (owner_user_id, meeting_date desc);

create table if not exists public.meeting_agenda_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.staff_meetings(id) on delete cascade,
  owner_user_id uuid not null,
  position integer not null default 0,
  section text not null check (section in ('actions', 'goals', 'incidents', 'family', 'staff', 'compliance', 'general')),
  title text not null check (char_length(title) between 1 and 300),
  detail text check (detail is null or char_length(detail) <= 2000),
  source_type text check (source_type is null or char_length(source_type) <= 40),
  source_id uuid,
  link text check (link is null or (char_length(link) <= 300 and link like '/%' and link not like '//%')),
  discussion_notes text check (discussion_notes is null or char_length(discussion_notes) <= 5000),
  decision text check (decision is null or char_length(decision) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists meeting_agenda_items_meeting_idx on public.meeting_agenda_items (meeting_id, position);
create unique index if not exists meeting_agenda_items_source_once
  on public.meeting_agenda_items (meeting_id, source_type, source_id) where source_id is not null;

create table if not exists public.meeting_actions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  meeting_id uuid not null references public.staff_meetings(id) on delete cascade,
  agenda_item_id uuid references public.meeting_agenda_items(id) on delete set null,
  description text not null check (char_length(description) between 1 and 500),
  assigned_to uuid,
  due_date date,
  status text not null default 'open' check (status in ('open', 'done', 'dropped')),
  done_note text check (done_note is null or char_length(done_note) <= 1000),
  done_at timestamptz,
  done_by uuid,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists meeting_actions_owner_idx on public.meeting_actions (owner_user_id, status, due_date);
create index if not exists meeting_actions_assignee_idx on public.meeting_actions (assigned_to, status);

create table if not exists public.meeting_suggestions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  author_user_id uuid not null default auth.uid(),
  author_kind text not null check (author_kind in ('staff', 'family')),
  child_id uuid references public.children(id) on delete set null,
  category text not null check (category in ('idea', 'concern', 'compliment', 'question')),
  body text not null check (char_length(body) between 1 and 2000),
  show_name boolean not null default true,
  status text not null default 'open' check (status in ('open', 'on_agenda', 'discussed', 'closed')),
  meeting_id uuid references public.staff_meetings(id) on delete set null,
  response text check (response is null or char_length(response) <= 1000),
  responded_at timestamptz,
  responded_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists meeting_suggestions_owner_idx on public.meeting_suggestions (owner_user_id, status, created_at desc);
create index if not exists meeting_suggestions_author_idx on public.meeting_suggestions (author_user_id, created_at desc);

-- =========================================
-- Row-level rules
-- =========================================
alter table public.staff_meetings enable row level security;
alter table public.meeting_agenda_items enable row level security;
alter table public.meeting_actions enable row level security;
alter table public.meeting_suggestions enable row level security;
revoke all on public.staff_meetings, public.meeting_agenda_items, public.meeting_actions, public.meeting_suggestions from anon;

create policy "Two-step login completed" on public.staff_meetings as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Two-step login completed" on public.meeting_agenda_items as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Two-step login completed" on public.meeting_actions as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Two-step login completed" on public.meeting_suggestions as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Meetings + agendas: the whole team reads them (on shift or not); the
-- Director/2IC plan and minute them.
create policy "Team reads meetings" on public.staff_meetings for select to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('staff')));
create policy "Managers plan meetings" on public.staff_meetings for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers minute meetings" on public.staff_meetings for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers remove planned meetings" on public.staff_meetings for delete to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')) and status = 'planned');

create policy "Team reads agendas" on public.meeting_agenda_items for select to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('staff')));
create policy "Managers write agendas" on public.meeting_agenda_items for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers edit agendas" on public.meeting_agenda_items for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers remove agenda items" on public.meeting_agenda_items for delete to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')));

-- Actions: the team reads them; managers set them; whoever an action is
-- assigned to can tick it off (the trigger limits them to that).
create policy "Team reads actions" on public.meeting_actions for select to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('staff')));
create policy "Managers set actions" on public.meeting_actions for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers and assignees update actions" on public.meeting_actions for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic'))
         or (assigned_to = (select auth.uid()) and owner_user_id in (select public.service_owner_ids_any_time('staff'))))
  with check (owner_user_id in (select public.service_owner_ids_any_time('staff')));
create policy "Managers remove actions" on public.meeting_actions for delete to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')));

-- Input: anyone on the team, or a family (about their own child), adds it;
-- they see their own; the Director/2IC see all and respond.
create policy "Staff and families add input" on public.meeting_suggestions for insert to authenticated
  with check (author_user_id = (select auth.uid()));
create policy "Authors see their own input" on public.meeting_suggestions for select to authenticated
  using (author_user_id = (select auth.uid()));
create policy "Managers see input" on public.meeting_suggestions for select to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers handle input" on public.meeting_suggestions for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Authors remove open input" on public.meeting_suggestions for delete to authenticated
  using (author_user_id = (select auth.uid()) and status = 'open');

-- =========================================
-- Stamping triggers
-- =========================================
create or replace function private.stamp_staff_meeting()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.status := 'planned';
    new.finalised_at := null; new.finalised_by := null;
  else
    if new.owner_user_id is distinct from old.owner_user_id or new.created_by is distinct from old.created_by then
      raise exception 'That can''t be changed.' using errcode = 'P0001';
    end if;
    if new.finalised_at is not null and old.finalised_at is null then
      new.finalised_at := now();
      new.finalised_by := auth.uid();
      new.status := 'held';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function private.stamp_staff_meeting() from public, anon, authenticated;
drop trigger if exists stamp_staff_meeting on public.staff_meetings;
create trigger stamp_staff_meeting before insert or update on public.staff_meetings
  for each row execute function private.stamp_staff_meeting();

-- Agenda items and actions belong to their meeting's centre.
create or replace function private.stamp_meeting_child_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare _owner uuid;
begin
  select m.owner_user_id into _owner from public.staff_meetings m where m.id = new.meeting_id;
  if _owner is null then
    raise exception 'Meeting not found.' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.meeting_id is distinct from old.meeting_id then
    raise exception 'That can''t be moved to another meeting.' using errcode = 'P0001';
  end if;
  new.owner_user_id := _owner;
  return new;
end $$;
revoke execute on function private.stamp_meeting_child_row() from public, anon, authenticated;
drop trigger if exists stamp_meeting_agenda_item on public.meeting_agenda_items;
create trigger stamp_meeting_agenda_item before insert or update on public.meeting_agenda_items
  for each row execute function private.stamp_meeting_child_row();

create or replace function private.stamp_meeting_action()
returns trigger language plpgsql security definer set search_path = public as $$
declare _owner uuid;
begin
  select m.owner_user_id into _owner from public.staff_meetings m where m.id = new.meeting_id;
  if _owner is null then
    raise exception 'Meeting not found.' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    if new.meeting_id is distinct from old.meeting_id then
      raise exception 'That can''t be moved to another meeting.' using errcode = 'P0001';
    end if;
    -- Someone ticking off their own action (not a manager) can only change its status.
    if _owner not in (select public.service_owner_ids_any_time('2ic'))
       and (new.description, new.assigned_to, new.due_date, new.agenda_item_id)
           is distinct from (old.description, old.assigned_to, old.due_date, old.agenda_item_id) then
      raise exception 'Only the Director or 2IC can change an action.' using errcode = 'P0001';
    end if;
  end if;
  if new.assigned_to is not null and not exists (
    select 1 from public.staff_memberships sm join public.services s on s.id = sm.service_id
    where s.director_user_id = _owner and sm.user_id = new.assigned_to and sm.status = 'active'
  ) then
    raise exception 'Actions can only be given to someone on this centre''s team.' using errcode = 'P0001';
  end if;
  new.owner_user_id := _owner;
  if new.status <> 'open' and (tg_op = 'INSERT' or old.status = 'open') then
    new.done_at := now();
    new.done_by := auth.uid();
  elsif new.status = 'open' then
    new.done_at := null; new.done_by := null;
  end if;
  return new;
end $$;
revoke execute on function private.stamp_meeting_action() from public, anon, authenticated;
drop trigger if exists stamp_meeting_action on public.meeting_actions;
create trigger stamp_meeting_action before insert or update on public.meeting_actions
  for each row execute function private.stamp_meeting_action();

create or replace function private.stamp_meeting_suggestion()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author_user_id := auth.uid();
    new.created_at := now();
    new.status := 'open';
    new.meeting_id := null;
    new.response := null; new.responded_at := null; new.responded_by := null;
    new.body := trim(new.body);
    if new.child_id is not null then
      -- A family, about their own child.
      if not public.is_linked_parent(new.child_id) then
        raise exception 'You can only send feedback about your own child.' using errcode = 'P0001';
      end if;
      new.author_kind := 'family';
      new.show_name := true;
      new.owner_user_id := (select c.owner_user_id from public.children c where c.id = new.child_id);
    else
      new.author_kind := 'staff';
      new.owner_user_id := public.my_service_owner_id();
      if new.owner_user_id is null then
        raise exception 'Only the centre''s team can add to the meeting list.' using errcode = 'P0001';
      end if;
    end if;
    return new;
  end if;
  if (new.owner_user_id, new.author_user_id, new.author_kind, new.child_id, new.category, new.body, new.show_name, new.created_at)
     is distinct from (old.owner_user_id, old.author_user_id, old.author_kind, old.child_id, old.category, old.body, old.show_name, old.created_at) then
    raise exception 'The original message can''t be changed.' using errcode = 'P0001';
  end if;
  new.response := nullif(trim(coalesce(new.response, '')), '');
  if new.response is distinct from old.response then
    new.responded_at := case when new.response is null then null else now() end;
    new.responded_by := case when new.response is null then null else auth.uid() end;
  end if;
  return new;
end $$;
revoke execute on function private.stamp_meeting_suggestion() from public, anon, authenticated;
drop trigger if exists stamp_meeting_suggestion on public.meeting_suggestions;
create trigger stamp_meeting_suggestion before insert or update on public.meeting_suggestions
  for each row execute function private.stamp_meeting_suggestion();

-- =========================================
-- Notifications
-- =========================================
-- An action given to someone (other than the person setting it).
create or replace function private.notify_meeting_action()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assigned_to is not null and new.assigned_to is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
    values (new.owner_user_id, new.assigned_to, 'meeting_action', 'A meeting action for you',
            left(new.description, 300)
              || case when new.due_date is not null then ' (by ' || to_char(new.due_date, 'FMDD Mon') || ')' else '' end,
            '/meetings#my-actions');
  end if;
  return new;
end $$;
revoke execute on function private.notify_meeting_action() from public, anon, authenticated;
drop trigger if exists notify_meeting_action on public.meeting_actions;
create trigger notify_meeting_action after insert or update on public.meeting_actions
  for each row execute function private.notify_meeting_action();

-- Minutes finished: tell the whole team.
create or replace function private.notify_meeting_minutes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.finalised_at is not null and old.finalised_at is null then
    insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
    select distinct new.owner_user_id, sm.user_id, 'meeting_minutes',
           left('Minutes: ' || new.title || ', ' || to_char(new.meeting_date, 'FMDD Mon'), 300),
           'The minutes and actions are ready to read.',
           '/meetings/' || new.id
    from public.staff_memberships sm join public.services s on s.id = sm.service_id
    where s.director_user_id = new.owner_user_id and sm.status = 'active' and sm.user_id <> auth.uid();
  end if;
  return new;
end $$;
revoke execute on function private.notify_meeting_minutes() from public, anon, authenticated;
drop trigger if exists notify_meeting_minutes on public.staff_meetings;
create trigger notify_meeting_minutes after update on public.staff_meetings
  for each row execute function private.notify_meeting_minutes();

-- Family feedback arrives: tell the Director and 2ICs. A reply: tell the family.
create or replace function private.notify_meeting_suggestion()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.author_kind = 'family' then
    insert into public.staff_notifications (owner_user_id, recipient_user_id, type, title, body, href)
    select distinct new.owner_user_id, sm.user_id, 'family_feedback',
           case new.category when 'concern' then 'A family raised a concern'
                             when 'compliment' then 'A family sent a compliment'
                             else 'A family sent feedback' end,
           left(new.body, 200),
           '/meetings#input'
    from public.staff_memberships sm join public.services s on s.id = sm.service_id
    where s.director_user_id = new.owner_user_id and sm.status = 'active' and sm.role in ('director', '2ic');
  elsif tg_op = 'UPDATE' and new.author_kind = 'family' and new.response is not null
        and new.response is distinct from old.response then
    insert into public.parent_notifications (recipient_user_id, type, title, body, href)
    values (new.author_user_id, 'feedback_reply', 'The centre replied to your feedback', left(new.response, 200), '/parent/feedback');
  end if;
  return new;
end $$;
revoke execute on function private.notify_meeting_suggestion() from public, anon, authenticated;
drop trigger if exists notify_meeting_suggestion on public.meeting_suggestions;
create trigger notify_meeting_suggestion after insert or update on public.meeting_suggestions
  for each row execute function private.notify_meeting_suggestion();

alter table public.staff_notifications drop constraint if exists staff_notifications_type_check;
alter table public.staff_notifications add constraint staff_notifications_type_check
  check (type in ('material_order_alert', 'birthday_reminder', 'immunisation_overdue', 'broadcast_message',
                  'discussion_raised', 'discussion_decided', 'home_learning_tried',
                  'meeting_action', 'meeting_minutes', 'family_feedback'));

alter table public.parent_notifications drop constraint if exists parent_notifications_type_check;
alter table public.parent_notifications add constraint parent_notifications_type_check
  check (type in (
    'observation_shared', 'new_message', 'permission_slip', 'wall_post_approved',
    'absence_acknowledged', 'broadcast_message', 'incident_update', 'daily_summary',
    'enrolment_update_reviewed', 'home_learning_idea', 'home_learning_reply', 'feedback_reply'
  ));
