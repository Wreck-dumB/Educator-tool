-- 0104: record the centre device used for each audit entry (gap report Q8;
-- NSW "regular review" of access to child data). The app sends the id of the
-- browser's registered device; the trigger keeps it only if it really is an
-- active device of that centre, and stores its label as at the time.

alter table public.audit_log
  add column if not exists device_id uuid references public.service_devices(id) on delete set null,
  add column if not exists device_label text;

create or replace function public.stamp_audit_device()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.device_label := null;
  if new.device_id is not null then
    select d.label into new.device_label
    from public.service_devices d
    where d.id = new.device_id and d.owner_user_id = new.owner_user_id and d.revoked_at is null;
    if new.device_label is null then
      new.device_id := null;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.stamp_audit_device() from public, anon, authenticated;
drop trigger if exists stamp_audit_device on public.audit_log;
create trigger stamp_audit_device before insert on public.audit_log
  for each row execute function public.stamp_audit_device();
