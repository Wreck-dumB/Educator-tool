// Restore drill: proves a backup from scripts/backup-db.mjs actually loads.
// Creates a throwaway schema `restore_drill` in the live database with a copy
// of every table's structure (columns, types, checks), loads every row from
// the backup, checks each table's row count and ids match the backup, then
// drops the schema. Live tables are never touched.
//
//   node scripts/restore-drill.mjs <backupDir> [--keep]
//
// A real restore (new Supabase project): run supabase/migrations in order,
// then load the same files into public/auth in this order with triggers off
// (`set session_replication_role = replica`), then upload storage/ files.

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import path from "node:path";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const ref = env.NEXT_PUBLIC_SUPABASE_URL.match(/\/\/([^.]+)\./)[1];
const dir = process.argv[2];
if (!dir) throw new Error("Usage: node scripts/restore-drill.mjs <backupDir>");
const keep = process.argv.includes("--keep");
const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));

async function sql(query) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const t = await r.text();
    if (r.ok) return JSON.parse(t);
    if (attempt >= 4 || (r.status < 500 && r.status !== 429)) throw new Error(`SQL ${r.status}: ${t.slice(0, 400)}`);
    await new Promise((res) => setTimeout(res, attempt * 2000));
  }
}

const t0 = Date.now();
await sql(`drop schema if exists restore_drill cascade; create schema restore_drill; revoke all on schema restore_drill from public, anon, authenticated;`);
const results = [];
for (const [full, info] of Object.entries(manifest.tables)) {
  const [s, n] = full.split(".");
  const target = `restore_drill."${s}__${n}"`;
  const json = gunzipSync(readFileSync(path.join(dir, info.file))).toString("utf8");
  const ok = createHash("sha256").update(json).digest("hex") === info.sha256;
  const rows = JSON.parse(json);
  await sql(`create table ${target} (like ${s}."${n}" including defaults including constraints including generated)`);
  const cols = (await sql(`select string_agg(quote_ident(column_name), ', ' order by ordinal_position) c from information_schema.columns
    where table_schema = '${s}' and table_name = '${n}' and is_generated = 'NEVER' and (generation_expression is null)`))[0].c;
  for (let i = 0; i < rows.length; i += 1000) {
    const chunk = JSON.stringify(rows.slice(i, i + 1000)).replace(/\$drill\$/g, "");
    await sql(`insert into ${target} (${cols}) select ${cols} from json_populate_recordset(null::${target}, $drill$${chunk}$drill$::json)`);
  }
  const hasId = rows.length > 0 && "id" in rows[0];
  const [{ count, ids }] = await sql(`select count(*)::int count, ${hasId ? `md5(coalesce(string_agg(id::text, ',' order by id::text), ''))` : "null"} ids from ${target}`);
  const expectIds = hasId ? createHash("md5").update(rows.map((r) => String(r.id)).sort().join(",")).digest("hex") : null;
  results.push({ table: full, backup: info.rows, loaded: count, fileOk: ok, idsMatch: hasId ? ids === expectIds : null });
}
if (!keep) await sql(`drop schema restore_drill cascade`);

const bad = results.filter((r) => !r.fileOk || r.loaded !== r.backup || r.idsMatch === false);
const total = results.reduce((a, r) => a + r.loaded, 0);
console.log(`Restore drill: ${results.length} tables, ${total} rows loaded in ${Math.round((Date.now() - t0) / 1000)}s.`);
console.log(bad.length ? `PROBLEMS:\n${bad.map((r) => JSON.stringify(r)).join("\n")}` : "Every table loaded with the same rows and ids as the backup.");
console.log(keep ? "Kept schema restore_drill for inspection (drop it when done)." : "Throwaway schema dropped.");
