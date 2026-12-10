-- 0096: sleep and rest risk assessment record (Reg 84C).
-- At least every 12 months, and as soon as practicable after any change that may
-- affect safety during sleep and rest. A record of each one must be kept, so
-- these can't be edited or deleted once saved (a new one supersedes).

create table if not exists public.sleep_risk_assessments (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  assessed_on date not null,
  reason text not null check (reason in ('annual', 'change')),
  change_details text check (char_length(change_details) <= 2000),
  matters jsonb not null,
  policy_updated boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_by_name text check (char_length(created_by_name) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists sleep_risk_owner_idx on public.sleep_risk_assessments(owner_user_id, assessed_on desc);
alter table public.sleep_risk_assessments enable row level security;

create policy "Two-step login completed" on public.sleep_risk_assessments as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Staff can view sleep risk assessments" on public.sleep_risk_assessments
  for select to authenticated using (owner_user_id in (select public.service_owner_ids_any_time('staff')));
create policy "Managers record sleep risk assessments" on public.sleep_risk_assessments
  for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic'))
              and created_by = (select auth.uid()));

create or replace function public.stamp_sleep_risk()
returns trigger language plpgsql set search_path = public as $$
begin
  new.created_by := auth.uid();
  new.created_at := now();
  if new.assessed_on > (now() at time zone 'Australia/Sydney')::date then
    raise exception 'The assessment date can''t be in the future.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.stamp_sleep_risk() from public, anon, authenticated;
drop trigger if exists stamp_sleep_risk on public.sleep_risk_assessments;
create trigger stamp_sleep_risk before insert on public.sleep_risk_assessments
  for each row execute function public.stamp_sleep_risk();
