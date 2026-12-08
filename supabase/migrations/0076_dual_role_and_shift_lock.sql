-- =========================================================================
-- 0076: staff who are also parents, and a real off-shift lock
--
-- 1. Responsible Person flag on staff_memberships. The Director (Approved
--    Provider / Nominated Supervisor) and anyone the Director marks as a
--    Responsible Person can see children's and families' information at any
--    time. Everyone else (2IC and Staff) only while signed in for a shift.
--    Existing 2ICs start as Responsible Persons so nobody loses access
--    without the Director deciding it.
--
-- 2. has_service_role() now also requires "on shift or exempt". It guards
--    ~80 tables, so the lock is enforced by the database, not just by a few
--    pages. Staff-admin and non-confidential tables (shift sign-in, roster,
--    leave, PD, policies, activities, programs, QIP...) switch to
--    has_service_role_any_time() so off-shift staff can still sign in and do
--    non-confidential work.
--
-- 3. Observation photos were readable by active staff of ANY centre (the
--    storage policy never checked which centre). Now scoped to the photo's
--    own centre, and shift-locked like the observations themselves.
--
-- 4. One login can be both: accept_child_invite no longer requires a
--    'parent' profile, and accepting a staff invite makes the profile
--    'educator' (staff view first) while keeping any family links.
-- =========================================================================

-- 1. Responsible Person ---------------------------------------------------
alter table public.staff_memberships
  add column if not exists is_responsible_person boolean not null default false;

update public.staff_memberships set is_responsible_person = true
where role = '2ic' and is_responsible_person = false;

-- 2. Shift-aware service role check ----------------------------------------
-- The original check, unchanged: active member of the service at min_role.
create or replace function public.has_service_role_any_time(_owner_user_id uuid, _min_role text)
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_memberships sm
    join public.services s on s.id = sm.service_id
    where s.director_user_id = _owner_user_id
      and sm.user_id = auth.uid()
      and sm.status = 'active'
      and (
        case sm.role when 'director' then 3 when '2ic' then 2 else 1 end
        >=
        case _min_role when 'director' then 3 when '2ic' then 2 else 1 end
      )
  );
$$;
grant execute on function public.has_service_role_any_time(uuid, text) to authenticated;

-- Director or Responsible Person, or signed in for a shift today (centre
-- time) and not yet signed out.
create or replace function public.service_shift_ok(_owner_user_id uuid)
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_memberships sm
    join public.services s on s.id = sm.service_id
    where s.director_user_id = _owner_user_id
      and sm.user_id = auth.uid()
      and sm.status = 'active'
      and (sm.role = 'director' or sm.is_responsible_person)
  )
  or exists (
    select 1
    from public.staff_attendance a
    where a.owner_user_id = _owner_user_id
      and a.user_id = auth.uid()
      and a.date = (now() at time zone 'Australia/Sydney')::date
      and a.signed_out_at is null
  );
$$;
grant execute on function public.service_shift_ok(uuid) to authenticated;

create or replace function public.has_service_role(_owner_user_id uuid, _min_role text)
returns boolean
language sql security definer stable
set search_path = public
as $$
  select public.has_service_role_any_time(_owner_user_id, _min_role)
     and public.service_shift_ok(_owner_user_id);
$$;

-- For the app: may the caller see children's/families' information now?
create or replace function public.my_child_data_access()
returns table (role text, is_responsible_person boolean, on_shift boolean, allowed boolean)
language sql security definer stable
set search_path = public
as $$
  with m as (
    select sm.role, sm.is_responsible_person, s.director_user_id
    from public.staff_memberships sm
    join public.services s on s.id = sm.service_id
    where sm.user_id = auth.uid() and sm.status = 'active'
    order by case sm.role when 'director' then 3 when '2ic' then 2 else 1 end desc
    limit 1
  ), shift as (
    select exists (
      select 1 from public.staff_attendance a, m
      where a.owner_user_id = m.director_user_id
        and a.user_id = auth.uid()
        and a.date = (now() at time zone 'Australia/Sydney')::date
        and a.signed_out_at is null
    ) as on_shift
  )
  select m.role, m.is_responsible_person, shift.on_shift,
         (m.role = 'director' or m.is_responsible_person or shift.on_shift)
  from m, shift;
$$;
grant execute on function public.my_child_data_access() to authenticated;

-- Staff-admin / non-confidential tables keep working off shift.
do $$
declare
  p record;
  any_time_tables text[] := array[
    'activity_eylf_links', 'audit_log', 'credit_ledger', 'daily_routines',
    'environment_safety_checks', 'form_templates', 'generated_activities',
    'material_order_alerts', 'materials', 'meal_plan_slots', 'meal_plans',
    'nqs_self_assessments', 'nqs_standard_ratings', 'policies', 'posters',
    'program_entries', 'programs', 'qip_daily_checkins', 'qip_items',
    'quality_improvement_plans', 'recipes', 'risk_assessments',
    'room_staff_counts', 'rooms', 'safe_work_procedures', 'service_access',
    'service_closures', 'services', 'shared_library_activities',
    'sparkplay_learning_settings', 'staff_attendance', 'staff_compliance',
    'staff_invites', 'staff_leave', 'staff_memberships', 'staff_pd_hours',
    'staff_reflections', 'staff_roster'
  ];
  new_qual text;
  new_check text;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where (schemaname = 'public' and tablename = any (any_time_tables))
       or (schemaname = 'storage' and tablename = 'objects'
           and coalesce(qual, '') || coalesce(with_check, '') like '%poster-images%')
  loop
    new_qual := regexp_replace(p.qual, '\mhas_service_role\(', 'has_service_role_any_time(', 'g');
    new_check := regexp_replace(p.with_check, '\mhas_service_role\(', 'has_service_role_any_time(', 'g');
    if new_qual is not distinct from p.qual and new_check is not distinct from p.with_check then
      continue;
    end if;
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if new_qual is not null then stmt := stmt || format(' using (%s)', new_qual); end if;
    if new_check is not null then stmt := stmt || format(' with check (%s)', new_check); end if;
    execute stmt;
  end loop;
end $$;

-- 3. Observation photos: own centre only (path is "<owner_user_id>/<file>") -
drop policy if exists "Staff can read observation photos" on storage.objects;
drop policy if exists "Staff can upload observation photos" on storage.objects;

create policy "Staff can read own centre observation photos"
  on storage.objects for select
  using (
    bucket_id = 'observation-photos'
    and public.has_service_role(((storage.foldername(name))[1])::uuid, 'staff')
  );

create policy "Staff can upload own centre observation photos"
  on storage.objects for insert
  with check (
    bucket_id = 'observation-photos'
    and public.has_service_role(((storage.foldername(name))[1])::uuid, 'staff')
  );

-- 4. One login, both roles -------------------------------------------------
create or replace function public.accept_child_invite(_token uuid)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  _invite record;
  _link_id uuid;
  _caller_email text;
begin
  -- Any signed-in account may accept: staff who are also parents use the
  -- same login. The invite must still match the caller's email.
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;

  select * into _invite
  from public.child_invites
  where token = _token and status = 'pending' and expires_at > now();

  if not found then
    raise exception 'Invite not found, expired, or already used';
  end if;

  select email into _caller_email from auth.users where id = auth.uid();
  if _caller_email is null or lower(_caller_email) != lower(_invite.invited_email) then
    raise exception 'This invite was sent to a different email address. Log in with that email, or ask for a new invite.';
  end if;

  insert into public.parent_child_links
    (parent_user_id, child_id, educator_user_id, created_via_invite_id)
  values
    (auth.uid(), _invite.child_id, _invite.educator_user_id, _invite.id)
  on conflict (parent_user_id, child_id) do nothing
  returning id into _link_id;

  if _link_id is null then
    select id into _link_id
    from public.parent_child_links
    where parent_user_id = auth.uid() and child_id = _invite.child_id;
  end if;

  if _link_id is not null then
    insert into public.conversations
      (parent_child_link_id, educator_user_id, parent_user_id, child_id)
    values
      (_link_id, _invite.educator_user_id, auth.uid(), _invite.child_id)
    on conflict (parent_child_link_id) do nothing;
  end if;

  -- A brand-new account accepting a family invite still needs a profile.
  insert into public.profiles (id, role, display_name)
  values (auth.uid(), 'parent', coalesce(_caller_email, 'Parent'))
  on conflict (id) do nothing;

  update public.child_invites set status = 'accepted', accepted_by = auth.uid(), accepted_at = now() where id = _invite.id;

  return _link_id;
end;
$$;

-- Does the caller have any linked children (i.e. a family view)?
create or replace function public.i_have_linked_children()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (select 1 from public.parent_child_links where parent_user_id = auth.uid());
$$;
grant execute on function public.i_have_linked_children() to authenticated;

-- A parent who joins as staff opens on the staff side; their family links
-- stay, and the app offers a switch to the family view.
create or replace function public.accept_staff_invite(_token uuid)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  _invite record;
  _membership_id uuid;
  _caller_email text;
begin
  select * into _invite from public.staff_invites
  where token = _token and status = 'pending' and expires_at > now();
  if not found then raise exception 'Invite not found, expired, or already used'; end if;

  select email into _caller_email from auth.users where id = auth.uid();
  if _caller_email is null or lower(_caller_email) != lower(_invite.invited_email) then
    raise exception 'This invite was sent to a different email address. Log in with that email, or ask for a new invite.';
  end if;

  if exists (select 1 from public.staff_memberships where service_id = _invite.service_id and user_id = auth.uid() and status = 'active') then
    raise exception 'You are already an active staff member of this service';
  end if;

  insert into public.staff_memberships (service_id, user_id, role, invited_by, is_responsible_person)
  values (_invite.service_id, auth.uid(), _invite.invited_role, _invite.invited_by, _invite.invited_role = '2ic')
  on conflict (service_id, user_id) do update set role = excluded.role, status = 'active', removed_at = null
  returning id into _membership_id;

  update public.staff_invites set status = 'accepted', accepted_by = auth.uid(), accepted_at = now() where id = _invite.id;

  insert into public.profiles (id, role, display_name)
  values (auth.uid(), 'educator', coalesce((select email from auth.users where id = auth.uid()), 'Staff member'))
  on conflict (id) do update set role = 'educator';

  return _membership_id;
end;
$$;
