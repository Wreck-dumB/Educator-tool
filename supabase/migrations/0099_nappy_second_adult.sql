-- 0099: "four eyes" on the nappy log (Rapid Child Safety Review 2025, rec 14:
-- at least 2 adults in the presence of a child wherever possible).
-- Records who did the change (always the signed-in user) and, optionally,
-- the other adult who could see. Not compulsory: small services can't
-- always have two adults, but the record shows when it happened.
alter table public.daily_nappy
  add column if not exists changed_by uuid default auth.uid(),
  add column if not exists second_adult text check (char_length(second_adult) <= 100);

create or replace function public.stamp_nappy_changed_by()
returns trigger language plpgsql set search_path = public as $$
begin
  new.changed_by := auth.uid();
  return new;
end $$;
revoke execute on function public.stamp_nappy_changed_by() from public, anon, authenticated;
drop trigger if exists stamp_nappy_changed_by on public.daily_nappy;
create trigger stamp_nappy_changed_by before insert on public.daily_nappy
  for each row execute function public.stamp_nappy_changed_by();
