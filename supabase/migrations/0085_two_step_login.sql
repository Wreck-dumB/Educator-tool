-- 0085: two-step login (authenticator app codes, TOTP).
--
-- * Anyone can turn it on for their own account. Once on, a password alone is
--   not enough: until the person enters a code, the session is "aal1" and the
--   database itself refuses every table (a RESTRICTIVE policy on all public
--   tables and stored files), so a stolen password can't be used through the
--   public API either, not just the web pages.
-- * Directors must turn it on (services.require_director_mfa, default on).
--   Demo centres are never required. The app's own test centres are switched
--   off so automated tests can still sign in (playwright/qa-mfa.script.js
--   turns it on temporarily to test it).

alter table public.services add column if not exists require_director_mfa boolean not null default true;
update public.services set require_director_mfa = false
 where name in ('TEST - SparkPlay Test Centre', 'QA Test Centre A', 'QA Test Centre B');

-- True when this session may use data: either the person has no verified
-- second step, or they have entered a code this session (aal2).
create or replace function public.mfa_ok()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or auth.uid() is null
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;
revoke execute on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- Must this person set up two-step login before using the staff side?
create or replace function public.mfa_setup_required()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
     and exists (
       select 1 from public.staff_memberships sm join public.services s on s.id = sm.service_id
        where sm.user_id = auth.uid() and sm.status = 'active' and sm.role = 'director'
          and s.require_director_mfa and not s.is_demo
     )
     and not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;
revoke execute on function public.mfa_setup_required() from public, anon;
grant execute on function public.mfa_setup_required() to authenticated;

-- Which of my staff have two-step login on (for the Director's Staff page).
create or replace function public.staff_mfa_status(_service_id uuid)
returns table (user_id uuid, enabled boolean)
language sql
stable
security definer
set search_path = public, auth
as $$
  select sm.user_id, exists (select 1 from auth.mfa_factors f where f.user_id = sm.user_id and f.status = 'verified')
    from public.staff_memberships sm join public.services s on s.id = sm.service_id
   where sm.service_id = _service_id and public.has_service_role_any_time(s.director_user_id, '2ic');
$$;
revoke execute on function public.staff_mfa_status(uuid) from public, anon;
grant execute on function public.staff_mfa_status(uuid) to authenticated;

-- The restrictive gate on every table and on stored files.
do $$
declare t text;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' loop
    execute format('drop policy if exists "Two-step login completed" on public.%I', t);
    execute format('create policy "Two-step login completed" on public.%I as restrictive for all to authenticated using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', t);
  end loop;
end $$;

drop policy if exists "Two-step login completed" on storage.objects;
create policy "Two-step login completed" on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));
