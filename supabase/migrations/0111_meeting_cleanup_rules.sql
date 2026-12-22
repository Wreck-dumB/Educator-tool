-- 0111: the Director can delete a held meeting (a mistake, a duplicate);
-- the Director/2IC can remove input (spam, duplicates).
drop policy if exists "Managers remove planned meetings" on public.staff_meetings;
create policy "Managers remove planned meetings; Director any" on public.staff_meetings for delete to authenticated
  using ((owner_user_id in (select public.service_owner_ids_any_time('2ic')) and status = 'planned')
         or owner_user_id in (select public.service_owner_ids_any_time('director')));
create policy "Managers remove input" on public.meeting_suggestions for delete to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')));
