-- 0084: fixes from the break-it pass (records that could vanish).
--
-- * Sleep and rest checks (daily_sleep): any educator could delete them. After
--   a sleep incident these are exactly the records the regulator asks for, so
--   they now fall under the same retention lock as other prescribed records
--   (3 years; a mistaken entry can still be removed within 24 hours).
-- * Medical management / health plans: same lock.
-- * Permission slips: deleting a slip silently deleted every family's signed
--   authorisation with it (Reg 102 excursion authorisations are prescribed
--   records). A slip that families have signed can't be deleted once it is
--   more than a day old.

do $$
declare t text;
begin
  foreach t in array array['daily_sleep', 'child_health_plans'] loop
    execute format('drop trigger if exists retention_lock on public.%I', t);
    execute format('create trigger retention_lock before delete on public.%I for each row execute function public.enforce_record_retention()', t);
  end loop;
end $$;

create or replace function public.guard_signed_permission_slip()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.retention_exempt(old.educator_user_id) then return old; end if;
  if old.created_at > now() - interval '24 hours' then return old; end if;
  if exists (select 1 from public.permission_slip_signatures s where s.slip_id = old.id) then
    raise exception 'Families have signed this permission slip. Signed authorisations must be kept 3 years (Reg 183), so it cannot be deleted. Close it instead.' using errcode = 'P0001';
  end if;
  return old;
end $$;
revoke execute on function public.guard_signed_permission_slip() from public, anon, authenticated;

drop trigger if exists retention_lock on public.permission_slips;
create trigger retention_lock before delete on public.permission_slips
  for each row execute function public.guard_signed_permission_slip();
