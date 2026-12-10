-- 0098: photo consent that actually applies to each child.
-- Until now consent lived on the parent's account and nothing checked it:
-- withdrawing only emailed the Director, and educators could still attach a
-- photo of that child. Now each child has an effective status, and
-- observation photos are only stored when every child in them has consent.
--
-- Paper consent (signed enrolment form) can be recorded for families not on
-- the app. Consent is reviewed every 12 months (gap report Q7; draft
-- Children's Online Privacy Code; Reg 168 photo/digital technology policy).

alter table public.children
  add column if not exists media_consent_on date,          -- paper / enrolment form signed on
  add column if not exists media_consent_refused boolean not null default false,
  add column if not exists media_consent_note text check (char_length(media_consent_note) <= 500);

-- A parent who withdrew can give consent again (it was blocked for a year).
create or replace function public.accept_media_consent(_version text default '1.0')
returns void language sql security definer set search_path = public as $$
  update public.profiles
  set media_consent_at = now(), media_consent_version = _version, media_consent_withdrawn_at = null
  where id = (select auth.uid())
    and (media_consent_at is null
         or media_consent_at < now() - interval '365 days'
         or media_consent_withdrawn_at is not null);
$$;
revoke execute on function public.accept_media_consent(text) from public, anon;
grant execute on function public.accept_media_consent(text) to authenticated;

-- Effective consent for children the caller may see as staff (any time).
create or replace function public.child_photo_consent(_child_ids uuid[])
returns table (child_id uuid, status text, detail text)
language sql security definer stable set search_path = public as $$
  with kids as (
    select c.id, c.media_consent_on, c.media_consent_refused
    from public.children c
    where c.id = any(_child_ids)
      and c.owner_user_id in (select public.service_owner_ids_any_time('staff'))
  ), parents as (
    select l.child_id, p.media_consent_at, p.media_consent_withdrawn_at
    from public.parent_child_links l join public.profiles p on p.id = l.parent_user_id
    where l.child_id in (select id from kids)
  )
  select k.id,
    case
      when k.media_consent_refused then 'refused'
      when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_withdrawn_at is not null) then 'withdrawn'
      when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_at > now() - interval '365 days')
        or k.media_consent_on > (now() at time zone 'Australia/Sydney')::date - 365 then 'given'
      when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_at is not null)
        or k.media_consent_on is not null then 'expired'
      else 'unknown'
    end,
    case
      when k.media_consent_refused then 'Family said no to photos'
      when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_withdrawn_at is not null) then 'A parent withdrew photo consent'
      else null
    end
  from kids k;
$$;
revoke execute on function public.child_photo_consent(uuid[]) from public, anon;
grant execute on function public.child_photo_consent(uuid[]) to authenticated;
