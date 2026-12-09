-- 0090: edit policies in place (with version history) and a shared
-- "for discussion" list where the team talks about a proposed change
-- (policy wording, a QIP item, a daily check-in concern) before the
-- Director or 2IC makes the final decision.

-- ---------------------------------------------------------------------------
-- Fix: QIP check-in "same day" used CURRENT_DATE, which is UTC on the server.
-- In Sydney that meant today's check-in couldn't be updated before ~10-11am.
drop policy if exists "Active staff can update same-day QIP check-in" on public.qip_daily_checkins;
create policy "Active staff can update same-day QIP check-in" on public.qip_daily_checkins
  for update to authenticated
  using (has_service_role_any_time(owner_user_id, 'staff')
         and checkin_date = (now() at time zone 'Australia/Sydney')::date)
  with check (has_service_role_any_time(owner_user_id, 'staff') and submitted_by = auth.uid());

-- ---------------------------------------------------------------------------
-- Policy versions: a copy of the policy as it was, saved every time it changes.
create table if not exists public.policy_versions (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies(id) on delete cascade,
  owner_user_id uuid not null,
  snapshot jsonb not null,
  change_note text check (char_length(change_note) <= 2000),
  changed_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists policy_versions_policy_idx on public.policy_versions(policy_id, created_at desc);
alter table public.policy_versions enable row level security;

create policy "Two-step login completed" on public.policy_versions as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Staff can view policy versions" on public.policy_versions
  for select to authenticated using (has_service_role_any_time(owner_user_id, 'staff'));
create policy "2IC+ can record policy versions" on public.policy_versions
  for insert to authenticated
  with check (has_service_role_any_time(owner_user_id, '2ic')
              and changed_by = auth.uid()
              and exists (select 1 from public.policies p where p.id = policy_id and p.owner_user_id = policy_versions.owner_user_id));
-- No update/delete: history is permanent.

alter table public.policies add column if not exists updated_at timestamptz;
alter table public.policies add column if not exists version int not null default 1;

-- ---------------------------------------------------------------------------
-- Proposals for discussion.
create table if not exists public.change_proposals (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  kind text not null check (kind in ('policy', 'qip_item', 'qip_checkin', 'qip_general')),
  policy_id uuid references public.policies(id) on delete cascade,
  qip_item_id uuid references public.qip_items(id) on delete cascade,
  quality_area_number int check (quality_area_number between 1 and 7),
  checkin_date date,
  title text not null check (char_length(title) between 1 and 300),
  details text check (char_length(details) <= 5000),
  -- policy: the full proposed policy + the version it was based on.
  -- qip_item: optional { status } to apply on acceptance.
  proposed jsonb,
  base_version int,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'withdrawn')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text check (char_length(decision_note) <= 2000),
  check (pg_column_size(proposed) <= 200000)
);
create index if not exists change_proposals_owner_idx on public.change_proposals(owner_user_id, status, created_at desc);
create index if not exists change_proposals_policy_idx on public.change_proposals(policy_id) where policy_id is not null;
alter table public.change_proposals enable row level security;

create policy "Two-step login completed" on public.change_proposals as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Staff can view proposals" on public.change_proposals
  for select to authenticated using (has_service_role_any_time(owner_user_id, 'staff'));
create policy "Staff can raise proposals" on public.change_proposals
  for insert to authenticated
  with check (has_service_role(owner_user_id, 'staff')
              and created_by = auth.uid()
              and status = 'open' and decided_by is null and decided_at is null
              and (policy_id is null or exists (select 1 from public.policies p where p.id = policy_id and p.owner_user_id = change_proposals.owner_user_id))
              and (qip_item_id is null or exists (select 1 from public.qip_items q where q.id = qip_item_id and q.owner_user_id = change_proposals.owner_user_id)));
-- Decisions (2IC+) and withdrawing your own open proposal.
create policy "2IC+ decide, authors withdraw" on public.change_proposals
  for update to authenticated
  using (has_service_role_any_time(owner_user_id, '2ic')
         or (created_by = auth.uid() and status = 'open'))
  with check (has_service_role_any_time(owner_user_id, '2ic')
              or (created_by = auth.uid() and status = 'withdrawn'));

-- Only the decision fields may change once raised (no rewriting what was proposed).
create or replace function public.guard_change_proposal_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.owner_user_id <> old.owner_user_id or new.kind <> old.kind
     or new.policy_id is distinct from old.policy_id or new.qip_item_id is distinct from old.qip_item_id
     or new.title <> old.title or new.details is distinct from old.details
     or new.proposed is distinct from old.proposed or new.base_version is distinct from old.base_version
     or new.created_by <> old.created_by or new.created_at <> old.created_at then
    raise exception 'A proposal can''t be changed once raised. Add a comment, or withdraw it and raise a new one.' using errcode = 'P0001';
  end if;
  if old.status <> 'open' then
    raise exception 'This proposal has already been decided.' using errcode = 'P0001';
  end if;
  if new.status in ('accepted', 'declined') then
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.guard_change_proposal_update() from public, anon, authenticated;
drop trigger if exists guard_change_proposal_update on public.change_proposals;
create trigger guard_change_proposal_update before update on public.change_proposals
  for each row execute function public.guard_change_proposal_update();

create table if not exists public.change_proposal_comments (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.change_proposals(id) on delete cascade,
  owner_user_id uuid not null,
  author_user_id uuid not null default auth.uid(),
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index if not exists change_proposal_comments_idx on public.change_proposal_comments(proposal_id, created_at);
alter table public.change_proposal_comments enable row level security;

create policy "Two-step login completed" on public.change_proposal_comments as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Staff can view proposal comments" on public.change_proposal_comments
  for select to authenticated using (has_service_role_any_time(owner_user_id, 'staff'));
create policy "Staff can comment on proposals" on public.change_proposal_comments
  for insert to authenticated
  with check (has_service_role(owner_user_id, 'staff')
              and author_user_id = auth.uid()
              and exists (select 1 from public.change_proposals cp
                          where cp.id = proposal_id and cp.owner_user_id = change_proposal_comments.owner_user_id));
create policy "Authors can delete own comments" on public.change_proposal_comments
  for delete to authenticated using (author_user_id = auth.uid());
