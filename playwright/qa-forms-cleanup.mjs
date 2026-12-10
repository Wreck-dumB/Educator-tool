/**
 * Removes the test data that qa-forms.script.js typed ("QA-AUTO ...",
 * "qa-auto@example.com") from the live database, via the Supabase Management
 * API (SUPABASE_ACCESS_TOKEN in .env.local).
 *
 *  - rows CREATED since <sinceISO> that contain the marker are deleted
 *    (record-retention lock bypassed for this transaction only);
 *  - older rows (fixtures the tester edited) only have the marked field reset
 *    to empty, never deleted.
 *
 * Usage: node playwright/qa-forms-cleanup.mjs <sinceISO> [--apply]
 * Without --apply it only reports what it would do.
 */
import fs from "node:fs";

const [, , since, flag] = process.argv;
if (!since) { console.error("usage: qa-forms-cleanup.mjs <sinceISO> [--apply]"); process.exit(1); }
const apply = flag === "--apply";
const env = Object.fromEntries(fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const ref = env.NEXT_PUBLIC_SUPABASE_URL.match(/\/\/([^.]+)\./)[1];

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${t}`);
  return JSON.parse(t);
}

const sinceLit = `'${since.replace(/'/g, "")}'::timestamptz`;
const body = `
declare r record; n int; has_created boolean; out text := '';
begin
  ${apply ? "set local sparkplay.purge_ok = 'on';" : ""}
  -- A test sleep can't be removed while checks point at it: remove the test sleeps' checks first.
  ${apply ? `delete from public.sleep_checks where sleep_id in (select id from public.daily_sleep where (notes like 'QA-AUTO%%' or notes = 'qa-auto@example.com') and created_at >= '${since}'::timestamptz);` : ""}
  for r in
    select c.table_name t, c.column_name col, c.is_nullable nullable
    from information_schema.columns c join information_schema.tables tb on tb.table_name=c.table_name and tb.table_schema='public' and tb.table_type='BASE TABLE'
    where c.table_schema='public' and c.data_type in ('text','character varying')
  loop
    execute format('select count(*) from public.%I where %I like ''QA-AUTO%%'' or %I = ''qa-auto@example.com''', r.t, r.col, r.col) into n;
    continue when n = 0;
    select exists(select 1 from information_schema.columns where table_schema='public' and table_name=r.t and column_name='created_at') into has_created;
    out := out || format('%s.%s: %s rows', r.t, r.col, n);
    if has_created then
      ${apply ? `execute format('delete from public.%I where (%I like ''QA-AUTO%%'' or %I = ''qa-auto@example.com'') and created_at >= ${sinceLit.replace(/'/g, "''")}', r.t, r.col, r.col);
      get diagnostics n = row_count; out := out || format(' (deleted %s)', n);` : ""}
      null;
    end if;
    ${apply ? `if r.nullable = 'YES' then
      execute format('update public.%I set %I = null where %I like ''QA-AUTO%%'' or %I = ''qa-auto@example.com''', r.t, r.col, r.col, r.col);
    else
      execute format('update public.%I set %I = '''' where %I like ''QA-AUTO%%'' or %I = ''qa-auto@example.com''', r.t, r.col, r.col, r.col);
    end if;
    get diagnostics n = row_count; out := out || format(' (reset %s older)', n);` : ""}
    out := out || E'\\n';
  end loop;
  raise notice '%', out;
  perform set_config('qa.out', out, true);
end`;

// DO blocks can't return rows, so wrap in a function call inside one transaction.
const res = await sql(`begin; create or replace function pg_temp.qa_cleanup() returns text language plpgsql as $f$ ${body.replace("begin\n", "begin\n").replace("raise notice '%', out;\n  perform set_config('qa.out', out, true);\nend", "return out;\nend")} $f$; select pg_temp.qa_cleanup() as report; commit;`);
console.log((apply ? "APPLIED\n" : "DRY RUN (add --apply)\n") + (res?.[0]?.report || "nothing found"));
