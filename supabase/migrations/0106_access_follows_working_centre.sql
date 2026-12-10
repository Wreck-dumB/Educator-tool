-- 0106: someone at more than one centre acts in ONE centre at a time: the one
-- they're working in (0105). Before this, database rules let them see and
-- write both centres at once, so lists (children, observations, ...) mixed
-- two centres' records. Anyone with a single centre is unaffected:
-- my_service_owner_id() is always that centre.

create or replace function public.service_owner_ids_any_time(_min_role text)
returns setof uuid language sql stable security definer set search_path = public as $$
  select s.director_user_id
  from public.staff_memberships sm
  join public.services s on s.id = sm.service_id
  where sm.user_id = auth.uid()
    and sm.status = 'active'
    and (case sm.role when 'director' then 3 when '2ic' then 2 else 1 end)
        >= (case _min_role when 'director' then 3 when '2ic' then 2 else 1 end)
    and s.director_user_id = public.my_service_owner_id()
$$;

create or replace function public.has_service_role_any_time(_owner_user_id uuid, _min_role text)
returns boolean language sql stable security definer set search_path = public as $$
  select _owner_user_id = public.my_service_owner_id()
     and exists (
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
