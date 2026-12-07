-- SparkPlay Learning (families see it as "SparkPlay at Home"), phase 2:
-- educator-picked play ideas for families to try at home.
--
-- Two tables:
--   sparkplay_learning_settings  one row per service (keyed, like every
--                                owner-scoped table here, by the Director's
--                                auth uid in owner_user_id)
--   home_learning_ideas          each idea, drafted by the app, checked by an
--                                educator, then sent to the child's families
--
-- source = 'family' is created now so phase 3 (families asking for ideas)
-- needs no schema change, but nothing in this phase writes it.

-- =========================================
-- Settings
-- =========================================
create table if not exists public.sparkplay_learning_settings (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  family_requests_enabled boolean not null default true,
  family_weekly_limit integer not null default 3 check (family_weekly_limit between 0 and 20),
  photos_allowed boolean not null default true,
  -- Room credit budgets: each room may use credits_per_child_per_month x
  -- (children enrolled in that room) per calendar month on educator-requested
  -- ideas. office_reserve_credits is never spent by SparkPlay Learning, so
  -- admin AI tools (policies, QIP, risk assessments...) always have credits left.
  credits_per_child_per_month integer not null default 2 check (credits_per_child_per_month between 0 and 50),
  office_reserve_credits integer not null default 20 check (office_reserve_credits >= 0),
  updated_at timestamptz not null default now()
);

alter table public.sparkplay_learning_settings enable row level security;

create policy "Staff can read their service's SparkPlay Learning settings"
  on public.sparkplay_learning_settings for select
  using (public.has_service_role(owner_user_id, 'staff'));

create policy "Managers can create SparkPlay Learning settings"
  on public.sparkplay_learning_settings for insert
  with check (public.has_service_role(owner_user_id, '2ic'));

create policy "Managers can update SparkPlay Learning settings"
  on public.sparkplay_learning_settings for update
  using (public.has_service_role(owner_user_id, '2ic'))
  with check (public.has_service_role(owner_user_id, '2ic'));

-- =========================================
-- Ideas
-- =========================================
create table if not exists public.home_learning_ideas (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  -- Room at the time the idea was requested, so a later room move doesn't
  -- shift past usage onto a different room's budget.
  room_id uuid references public.rooms(id) on delete set null,
  source text not null default 'educator' check (source in ('educator', 'family')),
  status text not null default 'draft' check (status in ('draft', 'sent', 'discarded')),
  title text not null,
  why_this_idea text not null default '',
  materials text[] not null default '{}',
  steps text[] not null default '{}',
  conversation_starters text[] not null default '{}',
  make_it_easier text,
  make_it_harder text,
  safety_note text,
  eylf_codes text[] not null default '{}',
  observation_id uuid references public.observations(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  sent_by uuid references auth.users(id) on delete set null,
  sent_at timestamptz,
  -- Family-side state, written only through set_home_learning_idea_family_state()
  family_saved_at timestamptz,
  family_dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists home_learning_ideas_child_idx
  on public.home_learning_ideas (child_id, status, created_at desc);
create index if not exists home_learning_ideas_owner_month_idx
  on public.home_learning_ideas (owner_user_id, source, created_at);

alter table public.home_learning_ideas enable row level security;

create policy "Staff can view their service's home learning ideas"
  on public.home_learning_ideas for select
  using (public.has_service_role(owner_user_id, 'staff'));

create policy "Staff can create home learning ideas for their service's children"
  on public.home_learning_ideas for insert
  with check (
    public.has_service_role(owner_user_id, 'staff')
    and exists (
      select 1 from public.children c
      where c.id = child_id and c.owner_user_id = home_learning_ideas.owner_user_id
    )
  );

create policy "Staff can edit their service's home learning ideas"
  on public.home_learning_ideas for update
  using (public.has_service_role(owner_user_id, 'staff'))
  with check (public.has_service_role(owner_user_id, 'staff'));

-- Families only ever see ideas that were actually sent to them. No parent
-- INSERT/UPDATE/DELETE policy: their Save / Not for us buttons go through the
-- narrow function below, so a parent can't rewrite an idea's content.
create policy "Linked parents can view sent home learning ideas"
  on public.home_learning_ideas for select
  using (status = 'sent' and public.is_linked_parent(child_id));

create or replace function public.set_home_learning_idea_family_state(_idea_id uuid, _action text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if _action not in ('save', 'unsave', 'dismiss') then
    raise exception 'invalid action';
  end if;

  update public.home_learning_ideas i
  set
    family_saved_at = case
      when _action = 'save' then now()
      when _action = 'unsave' then null
      else i.family_saved_at
    end,
    family_dismissed_at = case when _action = 'dismiss' then now() else i.family_dismissed_at end
  where i.id = _idea_id
    and i.status = 'sent'
    and public.is_linked_parent(i.child_id);
end;
$$;

revoke all on function public.set_home_learning_idea_family_state(uuid, text) from public;
grant execute on function public.set_home_learning_idea_family_state(uuid, text) to authenticated;

-- =========================================
-- Parent notification type for a newly sent idea
-- =========================================
alter table public.parent_notifications
  drop constraint if exists parent_notifications_type_check;
alter table public.parent_notifications
  add constraint parent_notifications_type_check
  check (type in (
    'observation_shared', 'new_message', 'permission_slip', 'wall_post_approved',
    'absence_acknowledged', 'broadcast_message', 'incident_update', 'daily_summary',
    'enrolment_update_reviewed', 'home_learning_idea'
  ));
