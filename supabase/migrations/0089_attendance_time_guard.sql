-- 0089: sign-in/out records can't be dated in the future or run backwards.
--
-- Break-it test 2026-12-09: a Staff login could write, straight through the
-- API, a child's attendance for TOMORROW and a sign-in time 6 hours ahead.
-- Attendance is a legal record (Reg 158), so that must be impossible.
-- Backdated corrections stay allowed: staff fix forgotten sign-outs, and every
-- change is already logged in attendance_record_history.
-- Centre time is Australia/Sydney (see CENTRE_TIME_ZONE in src/lib/dates.ts).
-- 10 minutes of slack covers device clocks that run a little fast.

create or replace function public.guard_sign_in_times()
returns trigger language plpgsql set search_path = public as $$
declare
  j jsonb := to_jsonb(new);
  d date;
  t_in timestamptz;
  t_out timestamptz;
begin
  if j ? 'date' and j->>'date' is not null then
    d := (j->>'date')::date;
    if d > (now() at time zone 'Australia/Sydney')::date then
      raise exception 'Sign-in records can''t be dated in the future.' using errcode = 'P0001';
    end if;
  end if;
  t_in := nullif(j->>'signed_in_at', '')::timestamptz;
  t_out := nullif(j->>'signed_out_at', '')::timestamptz;
  if t_in > now() + interval '10 minutes' or t_out > now() + interval '10 minutes' then
    raise exception 'Sign-in and sign-out times can''t be in the future.' using errcode = 'P0001';
  end if;
  if t_in is not null and t_out is not null and t_out < t_in then
    raise exception 'Sign-out time can''t be before the sign-in time.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.guard_sign_in_times() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['attendance_records', 'staff_attendance', 'visitors', 'visitor_log'] loop
    execute format('drop trigger if exists guard_sign_in_times on public.%I', t);
    execute format('create trigger guard_sign_in_times before insert or update on public.%I
                    for each row execute function public.guard_sign_in_times()', t);
  end loop;
end $$;
