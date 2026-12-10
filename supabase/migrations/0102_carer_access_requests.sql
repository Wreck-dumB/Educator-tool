-- 0102: a parent asks for another carer (second parent, grandparent) to get
-- app access; the Director/2IC checks it (custody orders, authorised
-- nominees) and approving creates the normal invite. Gap report Q13.

create table if not exists public.carer_access_requests (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  child_id uuid not null references public.children(id) on delete cascade,
  requested_by uuid not null default auth.uid(),
  carer_name text not null check (char_length(carer_name) between 1 and 120),
  carer_email text not null check (char_length(carer_email) between 3 and 254 and carer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  relationship text not null check (char_length(relationship) between 1 and 60),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists carer_access_one_pending
  on public.carer_access_requests (child_id, lower(carer_email)) where status = 'pending';
create index if not exists carer_access_owner_idx on public.carer_access_requests (owner_user_id, status);
alter table public.carer_access_requests enable row level security;

create policy "Two-step login completed" on public.carer_access_requests as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Parents ask for their own children" on public.carer_access_requests
  for insert to authenticated
  with check (requested_by = (select auth.uid())
    and exists (select 1 from public.parent_child_links l where l.child_id = carer_access_requests.child_id and l.parent_user_id = (select auth.uid())));
create policy "Parents see their own requests" on public.carer_access_requests
  for select to authenticated using (requested_by = (select auth.uid()));
create policy "Parents cancel pending requests" on public.carer_access_requests
  for delete to authenticated using (requested_by = (select auth.uid()) and status = 'pending');
create policy "Managers see carer requests" on public.carer_access_requests
  for select to authenticated using (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Managers decide carer requests" on public.carer_access_requests
  for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));

create or replace function public.stamp_carer_access_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.owner_user_id := (select c.owner_user_id from public.children c where c.id = new.child_id);
    new.requested_by := auth.uid();
    new.status := 'pending';
    new.decided_by := null;
    new.decided_at := null;
    new.created_at := now();
    new.carer_email := lower(trim(new.carer_email));
  else
    if (new.owner_user_id, new.child_id, new.requested_by, new.carer_name, new.carer_email, new.relationship, new.created_at)
       is distinct from (old.owner_user_id, old.child_id, old.requested_by, old.carer_name, old.carer_email, old.relationship, old.created_at) then
      raise exception 'Only the decision on a carer request can change.' using errcode = 'P0001';
    end if;
    if old.status <> 'pending' then
      raise exception 'This request has already been decided.' using errcode = 'P0001';
    end if;
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.stamp_carer_access_request() from public, anon, authenticated;
drop trigger if exists stamp_carer_access_request on public.carer_access_requests;
create trigger stamp_carer_access_request before insert or update on public.carer_access_requests
  for each row execute function public.stamp_carer_access_request();
