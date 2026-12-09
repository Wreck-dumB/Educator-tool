-- 0081: fixes from the break-it pass.
--
-- 1. rp_eligible() answered "is this person a Responsible Person / Director at
--    that centre?" for ANY person at ANY centre. Now only for yourself, or for
--    a centre you work at. (Server jobs, with no signed-in user, still work.)
-- 2. The public service-logos bucket let anyone list every centre's folder
--    (which are named by the Director's user id). Logos still load by their
--    public address; listing is now limited to your own folder.

create or replace function public.rp_eligible(_owner_user_id uuid, _user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (auth.uid() is null or _user = auth.uid() or public.has_service_role_any_time(_owner_user_id, 'staff'))
    and exists (
      select 1 from public.staff_memberships sm join public.services s on s.id = sm.service_id
      where s.director_user_id = _owner_user_id and sm.user_id = _user and sm.status = 'active'
        and (sm.role = 'director' or sm.is_responsible_person)
    );
$$;
revoke execute on function public.rp_eligible(uuid, uuid) from public, anon;
grant execute on function public.rp_eligible(uuid, uuid) to authenticated;

drop policy if exists "Anyone can view service logo objects" on storage.objects;
create policy "Director can list own service logo objects" on storage.objects
  for select using (bucket_id = 'service-logos' and name like (auth.uid()::text || '/%'));
