-- 0103: enrolment_folder_file_count was callable through the public API, so
-- any signed-in user could count the files in another family's enrolment
-- folder (if they knew the child's id). Only the storage upload policy needs
-- it: move it to a schema the API doesn't expose. (Break-it 2026-12-10.)

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.enrolment_folder_file_count(_folder text)
returns int language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects
  where bucket_id = 'enrolment-documents' and (storage.foldername(name))[1] = _folder;
$$;
revoke execute on function private.enrolment_folder_file_count(text) from public, anon;
grant execute on function private.enrolment_folder_file_count(text) to authenticated;

drop policy if exists "Enrolment documents: max 25 per child" on storage.objects;
create policy "Enrolment documents: max 25 per child" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'enrolment-documents'
              or private.enrolment_folder_file_count((storage.foldername(name))[1]) < 25);

drop function if exists public.enrolment_folder_file_count(text);

-- Nappy log: who changed the nappy is stamped on insert (0099) and must not
-- be rewritten later by an edit.
create or replace function public.stamp_nappy_changed_by()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.changed_by := auth.uid();
  else
    new.changed_by := old.changed_by;
  end if;
  return new;
end $$;
revoke execute on function public.stamp_nappy_changed_by() from public, anon, authenticated;
drop trigger if exists stamp_nappy_changed_by on public.daily_nappy;
create trigger stamp_nappy_changed_by before insert or update on public.daily_nappy
  for each row execute function public.stamp_nappy_changed_by();
