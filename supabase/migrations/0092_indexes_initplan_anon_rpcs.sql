-- Supabase advisors + busy-centre load test, 2026-12-10.

-- 1. Indexes for the tables that grow every day. daily_food/nappy/sleep had
--    only their primary key, so a day's chart read the whole table (452 ms
--    for one day of food in the 80-child test centre, 23,700 rows scanned).
create index if not exists daily_food_owner_date_idx on public.daily_food (owner_user_id, date);
create index if not exists daily_food_child_date_idx on public.daily_food (child_id, date);
create index if not exists daily_nappy_owner_date_idx on public.daily_nappy (owner_user_id, date);
create index if not exists daily_nappy_child_date_idx on public.daily_nappy (child_id, date);
create index if not exists daily_sleep_owner_date_idx on public.daily_sleep (owner_user_id, date);
create index if not exists daily_sleep_child_date_idx on public.daily_sleep (child_id, date);
-- Family views and child history filter by child only.
create index if not exists attendance_records_child_date_idx on public.attendance_records (child_id, date);
create index if not exists attendance_record_history_attendance_idx on public.attendance_record_history (attendance_id);
create index if not exists attendance_record_history_owner_idx on public.attendance_record_history (owner_user_id, changed_at desc);
-- Newest-first lists (observations paging, incident register).
create index if not exists observations_owner_observed_idx on public.observations (owner_user_id, observed_at desc);
create index if not exists child_incident_reports_owner_occurred_idx on public.child_incident_reports (owner_user_id, occurred_at desc);
create index if not exists observation_eylf_links_outcome_idx on public.observation_eylf_links (eylf_outcome_id);

-- 2. Policies that called auth.uid()/auth.jwt() bare ran it once per row.
--    Wrapped in a sub-select it runs once per query (Supabase's own advice);
--    the result is identical.
do $$
declare
  p record; q text; c text; stmt text; n int := 0;
  pat constant text := '(?<!SELECT )auth\.(uid|jwt|role)\(\)';
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public' and (coalesce(qual, '') || coalesce(with_check, '')) ~ pat
  loop
    q := case when p.qual is null then null else regexp_replace(p.qual, pat, '( SELECT auth.\1() AS \1)', 'g') end;
    c := case when p.with_check is null then null else regexp_replace(p.with_check, pat, '( SELECT auth.\1() AS \1)', 'g') end;
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if q is not null then stmt := stmt || format(' using (%s)', q); end if;
    if c is not null then stmt := stmt || format(' with check (%s)', c); end if;
    execute stmt;
    n := n + 1;
  end loop;
  raise notice 'wrapped auth calls in % policies', n;
end $$;

-- 3. Functions that change data have no business being called by someone
--    who isn't signed in. They already did nothing without a user (checked
--    2026-12-10), but start_new_service got as far as an insert. Signed-in
--    users keep access; the invite previews stay open for the invite pages.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('accept_child_invite', 'accept_media_consent', 'accept_staff_invite', 'accept_terms',
                        'end_charge', 'start_new_service', 'take_charge', 'withdraw_media_consent',
                        'set_home_learning_idea_family_state')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
