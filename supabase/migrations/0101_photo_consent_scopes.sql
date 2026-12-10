-- 0101: what a family's photo consent covers (gap report Q7; draft Children's
-- Online Privacy Code: specific, granular consent).
-- Base consent = photos inside the app, seen by the family and educators.
-- Separate opt-ins (default no):
--   group   : may appear in group photos other families in that group see
--   display : printed / shown on displays inside the centre
--   public  : centre website, social media, marketing
-- "group" is enforced: a group observation keeps its photo only if every child
-- in it has group consent. display/public are records for educators.

alter table public.profiles
  add column if not exists media_consent_group boolean not null default false,
  add column if not exists media_consent_display boolean not null default false,
  add column if not exists media_consent_public boolean not null default false;
alter table public.children
  add column if not exists media_consent_group boolean not null default false,
  add column if not exists media_consent_display boolean not null default false,
  add column if not exists media_consent_public boolean not null default false;

-- Parents (and staff-parents) set their own choices.
create or replace function public.set_media_consent_scopes(_group boolean, _display boolean, _public boolean)
returns void language sql security definer set search_path = public as $$
  update public.profiles
  set media_consent_group = coalesce(_group, false),
      media_consent_display = coalesce(_display, false),
      media_consent_public = coalesce(_public, false)
  where id = (select auth.uid());
$$;
revoke execute on function public.set_media_consent_scopes(boolean, boolean, boolean) from public, anon;
grant execute on function public.set_media_consent_scopes(boolean, boolean, boolean) to authenticated;

drop function if exists public.child_photo_consent(uuid[]);
create function public.child_photo_consent(_child_ids uuid[])
returns table (child_id uuid, status text, detail text, group_ok boolean, display_ok boolean, public_ok boolean)
language sql security definer stable set search_path = public as $$
  with kids as (
    select c.id, c.media_consent_on, c.media_consent_refused,
           c.media_consent_group, c.media_consent_display, c.media_consent_public
    from public.children c
    where c.id = any(_child_ids)
      and c.owner_user_id in (select public.service_owner_ids_any_time('staff'))
  ), parents as (
    select l.child_id, p.media_consent_at, p.media_consent_withdrawn_at,
           p.media_consent_group, p.media_consent_display, p.media_consent_public
    from public.parent_child_links l join public.profiles p on p.id = l.parent_user_id
    where l.child_id in (select id from kids)
  ), base as (
    select k.*,
      case
        when k.media_consent_refused then 'refused'
        when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_withdrawn_at is not null) then 'withdrawn'
        when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_at > now() - interval '365 days')
          or k.media_consent_on > (now() at time zone 'Australia/Sydney')::date - 365 then 'given'
        when exists (select 1 from parents p where p.child_id = k.id and p.media_consent_at is not null)
          or k.media_consent_on is not null then 'expired'
        else 'unknown'
      end as st,
      -- Scopes come from a current consent source; any parent saying no to a scope wins.
      exists (select 1 from parents p where p.child_id = k.id and p.media_consent_at > now() - interval '365 days') as app_current,
      k.media_consent_on > (now() at time zone 'Australia/Sydney')::date - 365 as paper_current
    from kids k
  )
  select b.id, b.st,
    case
      when b.media_consent_refused then 'Family said no to photos'
      when b.st = 'withdrawn' then 'A parent withdrew photo consent'
      else null
    end,
    b.st = 'given' and (
      (b.app_current and not exists (select 1 from parents p where p.child_id = b.id and p.media_consent_at > now() - interval '365 days' and not p.media_consent_group))
      or (not b.app_current and b.paper_current and b.media_consent_group)),
    b.st = 'given' and (
      (b.app_current and not exists (select 1 from parents p where p.child_id = b.id and p.media_consent_at > now() - interval '365 days' and not p.media_consent_display))
      or (not b.app_current and b.paper_current and b.media_consent_display)),
    b.st = 'given' and (
      (b.app_current and not exists (select 1 from parents p where p.child_id = b.id and p.media_consent_at > now() - interval '365 days' and not p.media_consent_public))
      or (not b.app_current and b.paper_current and b.media_consent_public))
  from base b;
$$;
revoke execute on function public.child_photo_consent(uuid[]) from public, anon;
grant execute on function public.child_photo_consent(uuid[]) to authenticated;
