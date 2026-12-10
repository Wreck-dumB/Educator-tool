-- 0105: people who work at more than one centre choose which one they're
-- working in. my_service_owner_id() picked "limit 1" with no order, so a
-- casual educator at two centres landed in either at random (break-it
-- 2026-12-10). Now: their chosen centre if they're still active there,
-- otherwise their earliest active membership.

alter table public.profiles add column if not exists working_service_id uuid references public.services(id) on delete set null;

create or replace function public.my_service_owner_id()
returns uuid language sql stable security definer set search_path = public as $$
  select s.director_user_id
  from public.staff_memberships sm
  join public.services s on s.id = sm.service_id
  where sm.user_id = (select auth.uid()) and sm.status = 'active'
  order by (sm.service_id = (select p.working_service_id from public.profiles p where p.id = (select auth.uid()))) desc nulls last,
           sm.created_at, sm.id
  limit 1;
$$;

create or replace function public.set_working_centre(_service_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.staff_memberships
                 where user_id = auth.uid() and service_id = _service_id and status = 'active') then
    return false;
  end if;
  update public.profiles set working_service_id = _service_id where id = auth.uid();
  return true;
end $$;
revoke execute on function public.set_working_centre(uuid) from public, anon;
grant execute on function public.set_working_centre(uuid) to authenticated;
