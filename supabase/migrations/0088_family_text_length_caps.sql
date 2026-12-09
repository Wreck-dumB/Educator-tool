-- 0088: length caps on free text that families can write.
--
-- The app's forms limit lengths, but a parent account can write straight to
-- the database with the public key. Break-it test 2026-12-09: a 2,000,000-
-- character records request was accepted. Repeated, that fills the database
-- (500 MB on the free plan) and slows the staff pages that load it.
-- messages.body and wall_posts.body were already capped.
-- Short fields 300 characters, long ones 5,000 (well above any real use).

do $$
declare
  r record;
  cap int;
  cname text;
begin
  for r in
    select * from (values
      ('behaviour_plan_family_responses', 'family_strategies', 5000),
      ('behaviour_plan_family_responses', 'home_context', 5000),
      ('child_contact_submissions', 'full_name', 300),
      ('child_contact_submissions', 'relationship', 300),
      ('child_contact_submissions', 'phone', 300),
      ('child_contact_submissions', 'email', 300),
      ('child_contact_submissions', 'address', 1000),
      ('child_contact_submissions', 'notes', 5000),
      ('child_contact_submissions', 'rejection_reason', 2000),
      ('child_enrolment_documents', 'document_type', 300),
      ('child_enrolment_documents', 'mime_type', 300),
      ('child_enrolment_documents', 'original_filename', 300),
      ('child_enrolment_documents', 'storage_path', 500),
      ('child_enrolment_documents', 'notes', 5000),
      ('child_enrolment_documents', 'rejection_reason', 2000),
      ('child_enrolment_submissions', 'first_name', 300),
      ('child_enrolment_submissions', 'address', 1000),
      ('child_enrolment_submissions', 'medical_practice_name', 300),
      ('child_enrolment_submissions', 'medical_practice_phone', 300),
      ('child_enrolment_submissions', 'medicare_number', 300),
      ('child_enrolment_submissions', 'current_interests', 5000),
      ('child_enrolment_submissions', 'additional_needs', 5000),
      ('child_enrolment_submissions', 'dietary_restrictions', 5000),
      ('child_enrolment_submissions', 'medical_conditions', 5000),
      ('child_enrolment_submissions', 'medical_management_plan', 5000),
      ('child_enrolment_submissions', 'rejection_reason', 2000),
      ('record_access_requests', 'records_requested', 5000),
      ('record_access_requests', 'response_notes', 5000),
      ('parent_notifications', 'title', 500),
      ('parent_notifications', 'body', 5000),
      ('parent_notifications', 'href', 1000),
      ('wall_posts', 'rejection_reason', 2000)
    ) as v(t, c, n)
  loop
    -- Skip columns that don't exist (keeps this re-runnable).
    continue when not exists (select 1 from information_schema.columns
                              where table_schema = 'public' and table_name = r.t and column_name = r.c);
    cname := left(r.t || '_' || r.c || '_len', 63);
    execute format('alter table public.%I drop constraint if exists %I', r.t, cname);
    execute format('alter table public.%I add constraint %I check (char_length(%I) <= %s)', r.t, cname, r.c, r.n);
  end loop;
end $$;

-- Enrolment document uploads: at most 25 files per child folder. Each file is
-- already capped at 5 MB by the bucket, but the count wasn't, so one family
-- could fill the 1 GB free storage with ~200 uploads.
create or replace function public.enrolment_folder_file_count(_folder text)
returns int language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects
  where bucket_id = 'enrolment-documents' and (storage.foldername(name))[1] = _folder;
$$;
revoke execute on function public.enrolment_folder_file_count(text) from public, anon;
grant execute on function public.enrolment_folder_file_count(text) to authenticated;

drop policy if exists "Enrolment documents: max 25 per child" on storage.objects;
create policy "Enrolment documents: max 25 per child" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'enrolment-documents'
              or public.enrolment_folder_file_count((storage.foldername(name))[1]) < 25);
