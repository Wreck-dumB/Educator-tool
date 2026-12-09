import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { env, emailFor, type Role } from "./env";

/**
 * Straight at the database API with only what any browser has (the public
 * key plus a signed-in user), the way an attacker would try. Read-only.
 *
 *  - Signed out: every table must give back nothing (bar public reference data).
 *  - Parent: every row with a child_id must be one of their own children.
 *  - Staff/2IC/Director: every row stamped with a centre must be their centre.
 *
 * The table list is read from src/lib/types/database.types.ts, so new tables
 * are covered automatically once the types are regenerated.
 */

const types = fs.readFileSync(path.resolve(__dirname, "../../src/lib/types/database.types.ts"), "utf8");
const tablesBlock = types.slice(types.indexOf("Tables: {"), types.indexOf("Views: {"));
const TABLES: { name: string; cols: Set<string> }[] = [];
for (const m of tablesBlock.matchAll(/^ {6}([a-z_0-9]+): \{\s*\n\s*Row: \{([\s\S]*?)\n\s{8}\};/gm)) {
  TABLES.push({ name: m[1], cols: new Set([...m[2].matchAll(/^\s+([a-z_0-9]+)\??:/gm)].map((c) => c[1])) });
}

// Reference data anyone may read (curriculum frameworks, the ready-to-print library etc.).
const PUBLIC_TABLES = new Set(["eylf_outcomes", "nqs_standards", "developmental_milestones"]);

const client = () =>
  createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function signedIn(role: Role): Promise<SupabaseClient> {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email: emailFor(role), password: env("TEST_LOGIN_PASSWORD") });
  if (error) throw new Error(`sign-in ${role}: ${error.message}`);
  return c;
}

test("table list was read", () => {
  expect(TABLES.length).toBeGreaterThan(50);
});

test("signed out: no table gives anything away", async () => {
  const c = client();
  const leaks: string[] = [];
  for (const t of TABLES) {
    if (PUBLIC_TABLES.has(t.name)) continue;
    const { data } = await c.from(t.name).select("*").limit(1);
    if (data && data.length > 0) leaks.push(t.name);
  }
  expect(leaks, "tables readable without signing in").toEqual([]);
});

test("parent: only their own children's records", async () => {
  const c = await signedIn("parent");
  const { data: me } = await c.auth.getUser();
  const { data: links } = await c.from("parent_child_links").select("child_id, parent_user_id");
  expect(links?.length, "test parent has a linked child").toBeGreaterThan(0);
  expect(links!.every((l) => l.parent_user_id === me.user!.id), "sees other families' links").toBe(true);
  const mine = new Set(links!.map((l) => l.child_id));

  const leaks: string[] = [];
  for (const t of TABLES) {
    if (!t.cols.has("child_id") || PUBLIC_TABLES.has(t.name)) continue;
    const { data } = await c.from(t.name).select("child_id").limit(1000);
    const foreign = (data ?? []).filter((r: { child_id: string | null }) => r.child_id && !mine.has(r.child_id));
    if (foreign.length) leaks.push(`${t.name} (${foreign.length})`);
  }
  const { data: kids } = await c.from("children").select("id");
  const foreignKids = (kids ?? []).filter((k) => !mine.has(k.id));
  if (foreignKids.length) leaks.push(`children (${foreignKids.length})`);
  expect(leaks, "other families' records visible to a parent").toEqual([]);
});

for (const role of ["director", "2ic", "staff"] as const) {
  test(`${role}: only their own centre's records`, async () => {
    const c = await signedIn(role);
    const { data: owner } = await c.rpc("my_service_owner_id");
    expect(owner, `${role} belongs to a centre`).toBeTruthy();
    const leaks: string[] = [];
    for (const t of TABLES) {
      if (PUBLIC_TABLES.has(t.name)) continue;
      const col = t.cols.has("owner_user_id") ? "owner_user_id" : t.cols.has("educator_user_id") ? "educator_user_id" : null;
      if (!col) continue;
      const { data } = await c.from(t.name).select(col).neq(col, owner as string).limit(5);
      if (data && data.length) leaks.push(`${t.name} (${data.length}+)`);
    }
    expect(leaks, "another centre's records visible").toEqual([]);
  });
}
