-- Fast access checks for busy centres.
--
-- Load test 2026-12-10 (80 children, 6 months of records): counting 960
-- observations took 1,049 ms, because every row ran has_service_role(),
-- a lookup that Postgres can't reuse between rows. Every row of a centre has
-- the same owner, so we work out "which centres may I see" ONCE per query
-- and match rows against that list: same answer, 14 ms.
--
--   has_service_role(x, 'r')          ->  x IN (SELECT service_owner_ids('r'))
--   has_service_role_any_time(x, 'r') ->  x IN (SELECT service_owner_ids_any_time('r'))
--
-- A NULL owner gives NULL (not allowed), as before. Policies calling the old
-- functions in any other shape are left alone (still correct, just slower).
-- The old functions stay for triggers, RPCs and future policies, but new
-- policies should use the set form.

create or replace function public.service_owner_ids_any_time(_min_role text)
returns setof uuid
language sql stable security definer
set search_path to 'public'
as $$
  select s.director_user_id
  from public.staff_memberships sm
  join public.services s on s.id = sm.service_id
  where sm.user_id = auth.uid()
    and sm.status = 'active'
    and (case sm.role when 'director' then 3 when '2ic' then 2 else 1 end)
        >= (case _min_role when 'director' then 3 when '2ic' then 2 else 1 end)
$$;

create or replace function public.service_owner_ids(_min_role text)
returns setof uuid
language sql stable security definer
set search_path to 'public'
as $$
  select o from public.service_owner_ids_any_time(_min_role) o
  where public.service_shift_ok(o)
$$;

-- Same callers as the functions they replace (policies run as the caller,
-- signed-out visitors included). Each only ever returns the caller's own centres.
revoke all on function public.service_owner_ids_any_time(text) from public;
revoke all on function public.service_owner_ids(text) from public;
grant execute on function public.service_owner_ids_any_time(text) to anon, authenticated, service_role;
grant execute on function public.service_owner_ids(text) to anon, authenticated, service_role;

do $$
declare
  p record;
  new_qual text;
  new_check text;
  stmt text;
  changed int := 0;
  -- (public.)has_service_role[_any_time](<column>, '<role>'::text)
  pat_any constant text := '(public\.)?has_service_role_any_time\(([a-z_][a-z0-9_.]*), ''([a-z0-9]+)''::text\)';
  pat constant text := '(public\.)?has_service_role\(([a-z_][a-z0-9_.]*), ''([a-z0-9]+)''::text\)';
begin
  for p in
    select schemaname, tablename, policyname, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'has_service_role'
  loop
    new_qual := p.qual;
    new_check := p.with_check;
    if new_qual is not null then
      new_qual := regexp_replace(new_qual, pat_any, '(\2 IN ( SELECT public.service_owner_ids_any_time(''\3''::text)))', 'g');
      new_qual := regexp_replace(new_qual, pat, '(\2 IN ( SELECT public.service_owner_ids(''\3''::text)))', 'g');
    end if;
    if new_check is not null then
      new_check := regexp_replace(new_check, pat_any, '(\2 IN ( SELECT public.service_owner_ids_any_time(''\3''::text)))', 'g');
      new_check := regexp_replace(new_check, pat, '(\2 IN ( SELECT public.service_owner_ids(''\3''::text)))', 'g');
    end if;
    continue when new_qual is not distinct from p.qual and new_check is not distinct from p.with_check;

    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if new_qual is not null then stmt := stmt || format(' using (%s)', new_qual); end if;
    if new_check is not null then stmt := stmt || format(' with check (%s)', new_check); end if;
    execute stmt;
    changed := changed + 1;
  end loop;
  raise notice 'fast access checks: % policies updated', changed;
end $$;
