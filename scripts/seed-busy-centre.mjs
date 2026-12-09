// Busy-centre load test data: a separate, fictional centre with ~80 children,
// 15 staff and 6 months of daily records, to check pages stay fast and
// reports hold up when a centre is full. Lives on the live database (the
// only one) but is its own centre, so no other centre can see it.
//
// Run:    node scripts/seed-busy-centre.mjs            (create; refuses if it exists)
//         node scripts/seed-busy-centre.mjs --delete   (remove the centre and its people)
//
// Logins (password = TEST_LOGIN_PASSWORD from .env.local; the addresses can't
// receive email):
//   busy-director@drsparkplay-loadtest.internal   Director
//   busy-2ic@drsparkplay-loadtest.internal        2IC
//   busy-staff1@drsparkplay-loadtest.internal     Staff (signed in for today's shift)
//   busy-parent@drsparkplay-loadtest.internal     Parent of two children
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const password = env.TEST_LOGIN_PASSWORD;
if (!password || password.length < 8) throw new Error("Add TEST_LOGIN_PASSWORD (8+ characters) to .env.local first.");
const ref = env.NEXT_PUBLIC_SUPABASE_URL.match(/\/\/([^.]+)\./)[1];
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const DOMAIN = "drsparkplay-loadtest.internal";
const SERVICE_NAME = "LOAD TEST - Busy Centre";
const STAFF_COUNT = 13; // plus Director and 2IC = 15
const people = [
  { key: "director", role: "director", name: "Busy Director" },
  { key: "2ic", role: "2ic", name: "Busy Second" },
  ...Array.from({ length: STAFF_COUNT }, (_, i) => ({ key: `staff${i + 1}`, role: "staff", name: `Busy Educator ${i + 1}` })),
  { key: "parent", role: "parent", name: "Busy Parent" },
].map((p) => ({ ...p, email: `busy-${p.key}@${DOMAIN}` }));

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`SQL ${r.status}: ${t.slice(0, 600)}`);
  return JSON.parse(t);
}

// The database clock is UTC; the centre runs on Sydney time.
const sydneyToday = (q) => q.replaceAll("current_date", "(now() at time zone 'Australia/Sydney')::date");

async function listOurUsers() {
  const found = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    found.push(...data.users.filter((u) => u.email?.endsWith(`@${DOMAIN}`)));
    if (data.users.length < 1000) break;
  }
  return found;
}

async function remove() {
  const users = await listOurUsers();
  const director = users.find((u) => u.email === `busy-director@${DOMAIN}`);
  if (director) {
    // Retention locks keep children's records for years; this is test data,
    // so lift them for this one transaction only, then remove the centre.
    const report = await sql(`begin;
      set local sparkplay.purge_ok = 'on';
      delete from public.messages where conversation_id in (select id from public.conversations where educator_user_id = '${director.id}');
      delete from public.conversations where educator_user_id = '${director.id}';
      delete from public.parent_child_links where educator_user_id = '${director.id}';
      delete from public.staff_memberships where service_id in (select id from public.services where director_user_id = '${director.id}');
      delete from public.services where director_user_id = '${director.id}';
      commit;`);
    void report;
  }
  for (const u of users) {
    const { error } = await admin.auth.admin.deleteUser(u.id);
    if (error) {
      // An owner-keyed record guarded by a retention lock stops the cascade: purge the owner's rows first.
      await sql(`begin; set local sparkplay.purge_ok = 'on';
        do $$ declare r record; begin
          for r in select c.table_name from information_schema.columns c join information_schema.tables t on t.table_name = c.table_name and t.table_schema = 'public' and t.table_type = 'BASE TABLE'
                   where c.table_schema = 'public' and c.column_name = 'owner_user_id'
          loop execute format('delete from public.%I where owner_user_id = %L', r.table_name, '${u.id}'); end loop;
        end $$; commit;`);
      const again = await admin.auth.admin.deleteUser(u.id);
      if (again.error) throw new Error(`delete ${u.email}: ${again.error.message}`);
    }
  }
  console.log(`Removed the busy centre and ${users.length} logins.`);
}

async function create() {
  if ((await listOurUsers()).length) throw new Error("The busy centre already exists. Run with --delete first.");
  const ids = {};
  for (const p of people) {
    const { data, error } = await admin.auth.admin.createUser({ email: p.email, password, email_confirm: true, user_metadata: { first_name: p.name } });
    if (error) throw new Error(`create ${p.email}: ${error.message}`);
    ids[p.key] = data.user.id;
  }
  const now = new Date().toISOString();
  const { error: profErr } = await admin.from("profiles").upsert(
    people.map((p) => ({
      id: ids[p.key],
      role: p.role === "parent" ? "parent" : "educator",
      display_name: p.name,
      terms_accepted_at: now,
      terms_version: "1.0",
      media_consent_at: now,
      media_consent_version: "1.0",
    })),
  );
  if (profErr) throw new Error(`profiles: ${profErr.message}`);
  const { data: service, error: svcErr } = await admin.from("services").insert({ director_user_id: ids.director, name: SERVICE_NAME, require_director_mfa: false }).select("id").single();
  if (svcErr) throw new Error(`services: ${svcErr.message}`);
  const { error: memErr } = await admin.from("staff_memberships").insert(
    people.filter((p) => p.role !== "parent").map((p) => ({ service_id: service.id, user_id: ids[p.key], role: p.role, is_responsible_person: p.role !== "staff" })),
  );
  if (memErr) throw new Error(`staff_memberships: ${memErr.message}`);

  const owner = ids.director;
  const staffIds = people.filter((p) => p.role !== "parent").map((p) => `'${ids[p.key]}'::uuid`).join(",");
  const t0 = Date.now();
  // All the history in one transaction, generated in the database.
  const res = await sql(sydneyToday(`
  begin;
  create temporary table busy_names(i int, n text) on commit drop;
  insert into busy_names select row_number() over () - 1, n from unnest(array[
    'Ava','Leo','Mia','Noah','Isla','Oliver','Zara','Jack','Ruby','Henry','Chloe','Lucas','Willow','Archie','Ivy','Hudson',
    'Matilda','Theo','Sienna','Max','Grace','Eli','Harper','Finn','Aria','Kai','Evie','Arlo','Lily','Banjo']) as n;

  with r(name, sort_order, capacity, min_m, max_m) as (values
    ('Babies',0,12,0,18),('Toddlers',1,15,18,36),('Junior Kindy',2,20,36,48),('Kindy',3,22,48,72),('Before & After School',4,15,60,144))
  insert into public.rooms(owner_user_id, name, sort_order, capacity, min_age_months, max_age_months)
  select '${owner}', name, sort_order, capacity, min_m, max_m from r;

  insert into public.children(owner_user_id, first_name, date_of_birth, room_id, current_interests, dietary_restrictions, is_anaphylaxis_risk)
  select '${owner}', n.n || ' ' || chr(65 + (g % 26)) || '.',
         (current_date - ((rm.min_age_months + (g * 7) % greatest(rm.max_age_months - rm.min_age_months, 1)) * 30.4)::int),
         rm.id,
         (array['blocks','water play','dinosaurs','drawing','music','sand pit','stories','bugs'])[1 + g % 8],
         case when g % 11 = 0 then 'No dairy' when g % 17 = 0 then 'Vegetarian' end,
         g % 23 = 0
  from generate_series(0, 79) g
  join busy_names n on n.i = g % 30
  join public.rooms rm on rm.owner_user_id = '${owner}' and rm.sort_order = case when g < 10 then 0 when g < 25 then 1 when g < 45 then 2 when g < 70 then 3 else 4 end;

  create temporary table busy_days on commit drop as
    select d::date as d from generate_series(current_date - 182, current_date, '1 day') d
    where extract(isodow from d) < 6
      -- Today only once the morning has happened (sign-in times can't be in the future).
      and (d < current_date or (now() at time zone 'Australia/Sydney')::time >= time '10:00');

  -- Each child comes about 4 days in 5; about 1 in 20 of those is marked absent.
  create temporary table busy_att on commit drop as
    select c.id child_id, bd.d, extract(year from age(bd.d, c.date_of_birth)) * 12 + extract(month from age(bd.d, c.date_of_birth)) as age_m,
           abs(hashtext(c.id::text || bd.d::text)) % 100 as h
    from public.children c cross join busy_days bd
    where c.owner_user_id = '${owner}' and abs(hashtext(c.id::text || bd.d::text)) % 100 < 80;

  insert into public.attendance_records(owner_user_id, child_id, date, status, signed_in_at, signed_in_by, signed_out_at, signed_out_by, wellbeing_level)
  select '${owner}', child_id, d,
         case when h < 4 then 'absent' when d = current_date then 'signed_in' else 'signed_out' end,
         case when h < 4 then null else (d + time '07:00' + (h % 150) * interval '1 minute') at time zone 'Australia/Sydney' end,
         case when h < 4 then null else 'Parent' end,
         case when h < 4 or d = current_date then null else (d + time '15:00' + (h % 180) * interval '1 minute') at time zone 'Australia/Sydney' end,
         case when h < 4 or d = current_date then null else 'Parent' end,
         case when h < 4 then null else 1 + h % 5 end
  from busy_att;

  insert into public.daily_sleep(owner_user_id, child_id, date, sleep_start, sleep_end, notes)
  select '${owner}', child_id, d, time '12:00' + (h % 30) * interval '1 minute',
         case when d = current_date then null else time '13:30' + (h % 60) * interval '1 minute' end,
         case when h % 9 = 0 then 'Took a while to settle' end
  from busy_att where h >= 4 and age_m < 48;

  insert into public.daily_nappy(owner_user_id, child_id, date, changed_at, nappy_type)
  select '${owner}', child_id, d, t, (array['wet','dirty','both','dry'])[1 + (h + k) % 4]
  from busy_att cross join lateral (values (1, time '09:30'), (2, time '12:45'), (3, time '15:15')) v(k, t)
  where h >= 4 and age_m < 36 and (d < current_date or t < (now() at time zone 'Australia/Sydney')::time);

  insert into public.daily_food(owner_user_id, child_id, date, meal_type, food_offered, amount_eaten)
  select '${owner}', child_id, d, m, (array['Fruit platter','Pasta bake','Rice and veg','Crackers and cheese','Wraps','Soup'])[1 + (h + k) % 6],
         (array['all','most','half','little'])[1 + (h * k) % 4]
  from busy_att cross join lateral (values (1, 'morning_tea'), (2, 'lunch'), (3, 'afternoon_tea')) v(k, m)
  where h >= 4 and d < current_date;

  insert into public.observations(owner_user_id, child_id, note_text, observed_at, observation_type, observation_title)
  select '${owner}', c.id,
         'Load test observation ' || k || ' for ' || c.first_name || ': explored ' || coalesce(c.current_interests, 'play') || ' with friends and talked about what happened next.',
         now() - (k * 9 + abs(hashtext(c.id::text)) % 9) * interval '1 day',
         (array['anecdotal','learning_story','jotting','photo_caption'])[1 + k % 4],
         'Busy day ' || k
  from public.children c cross join generate_series(1, 12) k where c.owner_user_id = '${owner}';

  insert into public.child_incident_reports(owner_user_id, child_id, record_type, occurred_at, location, description, action_taken, completed_by_name, parent_notified_at)
  select '${owner}', c.id, (array['injury','incident','illness'])[1 + k % 3],
         now() - (k * 3) * interval '1 day', 'Outdoor play area',
         'Load test incident ' || k || ': minor bump during play.', 'First aid given, child comforted.', 'Busy Educator ' || (1 + k % 13),
         now() - (k * 3) * interval '1 day' + interval '2 hours'
  from generate_series(1, 60) k
  join lateral (select id from public.children where owner_user_id = '${owner}' order by id offset (k * 7) % 80 limit 1) c on true;

  insert into public.medication_administration_log(owner_user_id, child_id, medication_name, dose, route, administered_at, administered_by_user_id, parent_authorised, authorised_by_name, authorisation_method, reason)
  select '${owner}', c.id, (array['Paracetamol','Ventolin','Antihistamine'])[1 + k % 3], '5 mL', (array['oral','inhaled','oral'])[1 + k % 3],
         now() - (k * 2) * interval '1 day', '${owner}', true, 'Parent', 'written_form', 'Load test'
  from generate_series(1, 80) k
  join lateral (select id from public.children where owner_user_id = '${owner}' order by id offset (k * 11) % 80 limit 1) c on true;

  insert into public.staff_attendance(owner_user_id, user_id, date, signed_in_at, signed_out_at)
  select '${owner}', s, bd.d, (bd.d + time '06:45') at time zone 'Australia/Sydney',
         case when bd.d = current_date then null else (bd.d + time '15:30') at time zone 'Australia/Sydney' end
  from busy_days bd cross join unnest(array[${staffIds}]) s
  where abs(hashtext(s::text || bd.d::text)) % 10 < 8 and not (s = '${ids.staff1}'::uuid and bd.d = current_date);

  -- The Staff test login is on shift right now (the off-shift lock would hide everything otherwise).
  insert into public.staff_attendance(owner_user_id, user_id, date, signed_in_at)
  values ('${owner}', '${ids.staff1}', current_date, now() - interval '1 minute');

  insert into public.room_staff_counts(owner_user_id, room_id, date, staff_count)
  select '${owner}', rm.id, bd.d, 2 + rm.sort_order % 2 from public.rooms rm cross join busy_days bd where rm.owner_user_id = '${owner}';

  with kids as (select id from public.children where owner_user_id = '${owner}' order by id limit 2),
  links as (insert into public.parent_child_links(parent_user_id, child_id, educator_user_id) select '${ids.parent}', id, '${owner}' from kids returning id, child_id),
  convs as (insert into public.conversations(parent_child_link_id, educator_user_id, parent_user_id, child_id) select id, '${owner}', '${ids.parent}', child_id from links returning id)
  insert into public.messages(conversation_id, sender_user_id, body, created_at, read_at)
  select cv.id, case when k % 2 = 0 then '${ids.parent}'::uuid else '${owner}'::uuid end, 'Load test message ' || k, now() - k * interval '1 day', now()
  from convs cv cross join generate_series(1, 30) k;

  commit;
  select (select count(*) from public.children where owner_user_id = '${owner}') children,
         (select count(*) from public.attendance_records where owner_user_id = '${owner}') attendance,
         (select count(*) from public.daily_food where owner_user_id = '${owner}') food,
         (select count(*) from public.daily_nappy where owner_user_id = '${owner}') nappy,
         (select count(*) from public.daily_sleep where owner_user_id = '${owner}') sleep,
         (select count(*) from public.observations where owner_user_id = '${owner}') observations,
         (select count(*) from public.staff_attendance where owner_user_id = '${owner}') staff_attendance;
`));
  console.log(`Seeded in ${((Date.now() - t0) / 1000).toFixed(1)}s`, res);
  console.log("Logins: busy-director / busy-2ic / busy-staff1 / busy-parent @" + DOMAIN);
}

if (process.argv.includes("--delete")) await remove();
else await create();
