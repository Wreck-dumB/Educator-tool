// Full backup of the live database to this computer: every table in public,
// the sign-in accounts (auth.users + auth.identities + MFA factors), and every
// uploaded file in storage. $0: uses the Management API, no pg_dump needed.
// The Supabase free plan keeps no backups you can download, so this is it.
//
//   node scripts/backup-db.mjs [outDir]       default D:/Backups/sparkplay/<date-time>
//   node scripts/restore-drill.mjs <backupDir> proves a backup loads (see there)
//
// Writes <table>.json.gz per table + manifest.json (row counts, checksums).
// Restoring needs the schema too: that's supabase/migrations in this repo.
// Health fields stay encrypted in the backup: keep FIELD_ENCRYPTION_KEY from
// .env.local somewhere safe as well, or those fields can't be read back.
// Contains personal data: keep it on this PC / an encrypted drive, never in git.
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const ref = env.NEXT_PUBLIC_SUPABASE_URL.match(/\/\/([^.]+)\./)[1];
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Australia/Sydney" }).replace(/[: ]/g, "-").slice(0, 16);
const outDir = process.argv[2] || `D:/Backups/sparkplay/${stamp}`;
mkdirSync(path.join(outDir, "storage"), { recursive: true });

async function sql(query) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const t = await r.text();
    if (r.ok) return JSON.parse(t);
    if (attempt >= 4 || r.status < 500 && r.status !== 429) throw new Error(`SQL ${r.status}: ${t.slice(0, 300)}`);
    await new Promise((res) => setTimeout(res, attempt * 2000));
  }
}

const PAGE = 5000;
const tables = (await sql(`
  select t.table_schema s, t.table_name n,
         exists (select 1 from information_schema.columns c where c.table_schema = t.table_schema and c.table_name = t.table_name and c.column_name = 'id') has_id
  from information_schema.tables t
  where t.table_type = 'BASE TABLE'
    and (t.table_schema = 'public' or (t.table_schema = 'auth' and t.table_name in ('users', 'identities', 'mfa_factors')) or (t.table_schema = 'storage' and t.table_name in ('buckets', 'objects')))
  order by 1, 2`));

const manifest = { createdAt: new Date().toISOString(), project: ref, tables: {}, files: {} };
let totalRows = 0;
for (const { s, n, has_id } of tables) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const [{ page }] = await sql(
      `select coalesce(json_agg(t), '[]'::json) page from (select * from ${s}.${n} order by ${has_id ? "id" : "ctid"} limit ${PAGE} offset ${offset}) t`,
    );
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  const json = JSON.stringify(rows);
  const file = `${s}.${n}.json.gz`;
  writeFileSync(path.join(outDir, file), gzipSync(json));
  manifest.tables[`${s}.${n}`] = { file, rows: rows.length, sha256: createHash("sha256").update(json).digest("hex") };
  totalRows += rows.length;
}

// Uploaded files (logos, photos, documents).
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const objects = await sql(`select bucket_id, name from storage.objects order by bucket_id, name`);
let bytes = 0;
for (const { bucket_id, name } of objects) {
  const { data, error } = await admin.storage.from(bucket_id).download(name);
  if (error) { manifest.files[`${bucket_id}/${name}`] = { error: error.message }; continue; }
  const buf = Buffer.from(await data.arrayBuffer());
  const dest = path.join(outDir, "storage", bucket_id, ...name.split("/"));
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
  manifest.files[`${bucket_id}/${name}`] = { bytes: buf.length, sha256: createHash("sha256").update(buf).digest("hex") };
  bytes += buf.length;
}

writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 1));
const failed = Object.entries(manifest.files).filter(([, f]) => f.error);
console.log(`Backed up ${Object.keys(manifest.tables).length} tables (${totalRows} rows) and ${objects.length - failed.length}/${objects.length} files (${Math.round(bytes / 1024)} KB) to ${outDir}`);
if (failed.length) console.log("Files that failed:", failed.map(([k, f]) => `${k}: ${f.error}`).join("; "));
