-- 0097: child-safe recruitment and induction record per staff member.
-- Steps from QLD's recruitment and induction guidance (Dec 2026) and ACECQA's
-- National Model Code for Recruitment in ECEC (Feb 2026, voluntary best
-- practice): prohibition register check, declarations, identity,
-- qualification authenticity, interview, 2+ referee checks (incl. most
-- recent supervisor), and induction before working with children.
-- WWCC verification and training records stay in staff_compliance.

create table if not exists public.staff_screening (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  staff_user_id uuid not null,
  checks jsonb not null default '{}'::jsonb,
  referees jsonb not null default '[]'::jsonb,
  induction jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (owner_user_id, staff_user_id),
  check (jsonb_typeof(checks) = 'object' and jsonb_typeof(induction) = 'object' and jsonb_typeof(referees) = 'array'),
  check (octet_length(checks::text) + octet_length(referees::text) + octet_length(induction::text) < 60000)
);
alter table public.staff_screening enable row level security;

create policy "Two-step login completed" on public.staff_screening as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Managers manage staff screening" on public.staff_screening
  for all to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
create policy "Staff see their own screening" on public.staff_screening
  for select to authenticated using (staff_user_id = (select auth.uid()));

create or replace function public.stamp_staff_screening()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
revoke execute on function public.stamp_staff_screening() from public, anon, authenticated;
drop trigger if exists stamp_staff_screening on public.staff_screening;
create trigger stamp_staff_screening before insert or update on public.staff_screening
  for each row execute function public.stamp_staff_screening();
